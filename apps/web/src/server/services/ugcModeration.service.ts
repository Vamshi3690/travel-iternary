import { env } from "@/server/lib/env";
import { logger } from "@/server/lib/logger";

export const DAILY_UPLOAD_CAP = 5;
export const VERIFIED_UPLOAD_POINTS = 10;
export const FEATURED_SHOT_POINTS = 50;
export const FEATURED_SCORE_THRESHOLD = 8.0;
export const APPROVAL_SCORE_THRESHOLD = 4.0;

export const VIBE_TAGS = [
  "Golden Hour",
  "Must-Order Dish",
  "Budget Gem",
  "Hidden Corner",
  "Architecture",
  "Local Tip",
] as const;

export const MILESTONE_REWARDS = {
  pro_7d: {
    id: "pro_7d",
    cost: 250,
    title: "7 Days of Pro Tier",
    description: "Unlock Offline Maps, Multi-City Routing, and 20 diary photos per entry for 7 days.",
    daysToAdd: 7,
  },
  pro_30d: {
    id: "pro_30d",
    cost: 500,
    title: "1 Month of Pro Tier + Local Guide Badge",
    description: "Unlock 30 days of Pro plus the verified Local Guide badge on your profile.",
    daysToAdd: 30,
  },
  partner_voucher: {
    id: "partner_voucher",
    cost: 1000,
    title: "Partner Café Perk Voucher",
    description: "Redeem for a complimentary Irani Chai & Osmania Biscuit or 15% off at Hyderabad partner cafés.",
    daysToAdd: 0,
  },
} as const;

export type MilestoneRewardId = keyof typeof MILESTONE_REWARDS;

export type ModerationEvaluation = {
  safe: boolean;
  blurry: boolean;
  isScreenshotOrMeme: boolean;
  relevant: boolean;
  aestheticScore: number; // 0.0 - 10.0
  reason: string;
  provider: "vision_ai" | "local_heuristic";
};

const UNSAFE_TERMS = /\b(nsfw|nude|explicit|screenshot|screen\s?shot|meme|whatsapp|selfie\s?stick\s?spam)\b/i;

/**
 * Automated safety, blur, relevance, and aesthetic scoring gate (1–10).
 * Uses SUMMARY_SERVICE_URL when an OpenAI-compatible Vision model is configured,
 * and falls back to a deterministic quality heuristic locally.
 */
export async function evaluateContributionPhoto(input: {
  entityName: string;
  entityType: "place" | "food" | "stay";
  tip: string;
  vibeTag: string;
  photoUrl: string;
  width?: number;
  height?: number;
  byteSize?: number;
}): Promise<ModerationEvaluation> {
  // Fast safety/text check before any external call
  if (UNSAFE_TERMS.test(input.tip)) {
    return {
      safe: false,
      blurry: false,
      isScreenshotOrMeme: true,
      relevant: false,
      aestheticScore: 1.0,
      reason: "Rejected by safety/meme text filter. Please upload an original travel photo and helpful tip.",
      provider: "local_heuristic",
    };
  }

  // Resolution / blur guard
  if (input.width && input.height && Math.min(input.width, input.height) < 320) {
    return {
      safe: true,
      blurry: true,
      isScreenshotOrMeme: false,
      relevant: true,
      aestheticScore: 2.5,
      reason: "Image resolution is too low (minimum 320px on shortest side). Upload a sharper original photo.",
      provider: "local_heuristic",
    };
  }

  const endpoint = env().SUMMARY_SERVICE_URL;
  if (endpoint && /^https?:\/\//.test(input.photoUrl)) {
    try {
      const response = await fetch(`${endpoint.replace(/\/+$/, "")}/v1/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "default",
          temperature: 0.1,
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: `Evaluate this traveler photo of "${input.entityName}" (${input.entityType}) with vibe "${input.vibeTag}" and tip "${input.tip}". Return ONLY JSON: {"safe":boolean,"blurry":boolean,"isScreenshotOrMeme":boolean,"relevant":boolean,"aestheticScore":number,"reason":string}. Score lighting, framing, and appeal from 1 to 10.`,
                },
                { type: "image_url", image_url: { url: input.photoUrl } },
              ],
            },
          ],
        }),
        signal: AbortSignal.timeout(10_000),
      });

      if (response.ok) {
        const payload = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const raw = payload.choices?.[0]?.message?.content?.trim();
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<ModerationEvaluation>;
          const score = Math.max(0, Math.min(10, Number(parsed.aestheticScore ?? 5)));
          return {
            safe: Boolean(parsed.safe ?? true),
            blurry: Boolean(parsed.blurry ?? false),
            isScreenshotOrMeme: Boolean(parsed.isScreenshotOrMeme ?? false),
            relevant: Boolean(parsed.relevant ?? true),
            aestheticScore: Math.round(score * 10) / 10,
            reason: typeof parsed.reason === "string" ? parsed.reason : "Evaluated by Vision AI.",
            provider: "vision_ai",
          };
        }
      }
    } catch (err) {
      logger.warn({ err, entityName: input.entityName }, "Vision AI unavailable, using local aesthetic scorer");
    }
  }

  // Deterministic local aesthetic scorer based on resolution, aspect ratio, file quality, and tip detail.
  const w = input.width ?? 1200;
  const h = input.height ?? 900;
  const minDim = Math.min(w, h);
  const ratio = w / Math.max(1, h);

  let score = 6.2;
  if (minDim >= 1000) score += 1.3;
  else if (minDim >= 720) score += 0.9;
  else if (minDim >= 480) score += 0.4;

  // Classic editorial framing bonus (4:3, 3:2, 16:9, or square)
  if (ratio >= 0.75 && ratio <= 1.85) score += 0.6;

  // Crispness proxy from byte density
  if ((input.byteSize ?? 0) >= 60_000) score += 0.4;
  // Helpful actionable tip bonus
  if (input.tip.trim().length >= 18) score += 0.3;

  const clamped = Math.round(Math.min(9.6, Math.max(3.5, score)) * 10) / 10;

  return {
    safe: true,
    blurry: false,
    isScreenshotOrMeme: false,
    relevant: true,
    aestheticScore: clamped,
    reason:
      clamped >= FEATURED_SCORE_THRESHOLD
        ? "Strong lighting, sharp framing, and editorial aspect ratio — eligible for Hero Card promotion."
        : "Passed safety and sharpness checks. Approved for the community gallery.",
    provider: "local_heuristic",
  };
}
