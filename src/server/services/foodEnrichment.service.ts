export { suggestFoodTags } from "@/lib/food-enrichment";
export type { ReviewNote, TagSuggestion } from "@/lib/food-enrichment";

import { suggestFoodTags, type ReviewNote, type TagSuggestion } from "@/lib/food-enrichment";
import { env } from "@/server/lib/env";
import { logger } from "@/server/lib/logger";

/**
 * Enrich a food spot with review-backed tags.
 * Uses SUMMARY_SERVICE_URL (OpenAI-compatible endpoint) when configured,
 * and gracefully falls back to the deterministic local keyword tagger.
 */
export async function enrichFoodWithLLM(
  spotId: string,
  reviews: ReviewNote[],
): Promise<{ provider: "llm" | "local"; suggestions: TagSuggestion[] }> {
  const endpoint = env().SUMMARY_SERVICE_URL;
  if (!endpoint || reviews.length === 0) {
    return { provider: "local", suggestions: suggestFoodTags(spotId, reviews) };
  }

  try {
    const prompt = [
      `Extract up to 5 concise vibe/atmosphere tags for spot "${spotId}" supported strictly by these reviews.`,
      `Return JSON array of objects: [{"tag":"...","evidence":"short quote","source":"..."}].`,
      `Never invent dietary or price claims.`,
      JSON.stringify(reviews.slice(0, 12)),
    ].join("\n");

    const response = await fetch(`${endpoint.replace(/\/+$/, "")}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "default",
        temperature: 0.1,
        messages: [{ role: "user", content: prompt }],
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      throw new Error(`Enrichment endpoint returned ${response.status}`);
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = payload.choices?.[0]?.message?.content?.trim();
    if (!raw) throw new Error("Empty LLM response");

    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) throw new Error("Expected JSON array");

    const suggestions: TagSuggestion[] = parsed
      .filter(
        (item): item is TagSuggestion =>
          typeof item === "object" &&
          item !== null &&
          typeof (item as TagSuggestion).tag === "string" &&
          typeof (item as TagSuggestion).evidence === "string" &&
          typeof (item as TagSuggestion).source === "string",
      )
      .slice(0, 5);

    return { provider: "llm", suggestions };
  } catch (err) {
    logger.warn({ err, spotId }, "LLM food enrichment unavailable, falling back to local tagger");
    return { provider: "local", suggestions: suggestFoodTags(spotId, reviews) };
  }
}
