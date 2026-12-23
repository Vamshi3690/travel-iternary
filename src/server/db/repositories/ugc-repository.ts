import { and, desc, eq, gte, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "@/server/db/schema";
import {
  APPROVAL_SCORE_THRESHOLD,
  DAILY_UPLOAD_CAP,
  evaluateContributionPhoto,
  FEATURED_SCORE_THRESHOLD,
  FEATURED_SHOT_POINTS,
  MILESTONE_REWARDS,
  VERIFIED_UPLOAD_POINTS,
  type MilestoneRewardId,
} from "@/server/services/ugcModeration.service";

export type PromotedCover = {
  contributionId: string;
  entityType: "place" | "food" | "stay";
  entityId: string;
  photoUrl: string;
  authorHandle: string;
  aestheticScore: number;
  tip: string;
  vibeTag: string;
};

/** Count how many point-earning contributions this user uploaded in the last 24 hours. */
export async function getUserUploadsTodayCount(
  db: NodePgDatabase<typeof schema>,
  userId: string,
): Promise<number> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [{ value }] = await db
    .select({ value: sql<number>`count(*)` })
    .from(schema.entityContributions)
    .where(
      and(
        eq(schema.entityContributions.userId, userId),
        gte(schema.entityContributions.createdAt, since),
      ),
    );
  return Number(value);
}

/** Check if an identical photo fingerprint has already been uploaded (anti-farming). */
export async function hasFileFingerprint(
  db: NodePgDatabase<typeof schema>,
  fingerprint: string,
): Promise<boolean> {
  const [existing] = await db
    .select({ id: schema.entityContributions.id })
    .from(schema.entityContributions)
    .where(eq(schema.entityContributions.fileFingerprint, fingerprint));
  return Boolean(existing);
}

/** Full pipeline: validate anti-abuse -> save pending -> moderate -> auto-promote hero -> grant points. */
export async function submitAndModerateContribution(
  db: NodePgDatabase<typeof schema>,
  input: {
    userId: string;
    authorHandle: string;
    entityType: "place" | "food" | "stay";
    entityId: string;
    entityName: string;
    photoUrl: string;
    storageKey?: string | null;
    fileFingerprint: string;
    tip: string;
    vibeTag: string;
    licenseAccepted: boolean;
    width?: number;
    height?: number;
    byteSize?: number;
  },
) {
  if (!input.licenseAccepted) {
    return {
      ok: false as const,
      status: 400,
      error: "You must confirm photo ownership and grant a display license before uploading.",
    };
  }

  const uploadsToday = await getUserUploadsTodayCount(db, input.userId);
  if (uploadsToday >= DAILY_UPLOAD_CAP) {
    return {
      ok: false as const,
      status: 429,
      error: `Daily upload limit reached (${DAILY_UPLOAD_CAP} point-earning photos per 24 hours). Come back tomorrow!`,
    };
  }

  if (await hasFileFingerprint(db, input.fileFingerprint)) {
    return {
      ok: false as const,
      status: 409,
      error: "This exact photo has already been uploaded. Please contribute a new original photo.",
    };
  }

  const contributionId = `contrib_${randomUUID()}`;
  const cleanHandle = input.authorHandle.replace(/[^a-zA-Z0-9_]/g, "").slice(0, 32) || "traveler";

  await db.insert(schema.entityContributions).values({
    id: contributionId,
    userId: input.userId,
    authorHandle: cleanHandle,
    entityType: input.entityType,
    entityId: input.entityId,
    entityName: input.entityName,
    photoUrl: input.photoUrl,
    storageKey: input.storageKey ?? null,
    fileFingerprint: input.fileFingerprint,
    tip: input.tip.trim(),
    vibeTag: input.vibeTag,
    licenseAccepted: true,
    moderationStatus: "pending",
    aestheticScore: 0,
    isHeroCover: false,
  });

  const evalResult = await evaluateContributionPhoto({
    entityName: input.entityName,
    entityType: input.entityType,
    tip: input.tip,
    vibeTag: input.vibeTag,
    photoUrl: input.photoUrl,
    width: input.width,
    height: input.height,
    byteSize: input.byteSize,
  });

  const passed =
    evalResult.safe &&
    !evalResult.blurry &&
    !evalResult.isScreenshotOrMeme &&
    evalResult.relevant &&
    evalResult.aestheticScore >= APPROVAL_SCORE_THRESHOLD;

  let moderationStatus: "approved" | "featured" | "rejected" = "rejected";
  let isHeroCover = false;
  let pointsGranted = 0;
  let rewardType: "verified_upload" | "featured_shot" | null = null;

  if (passed) {
    moderationStatus = "approved";
    pointsGranted = VERIFIED_UPLOAD_POINTS;
    rewardType = "verified_upload";

    // Auto-promote to Primary Card Cover Image if score >= 8.0 and beats current hero cover.
    if (evalResult.aestheticScore >= FEATURED_SCORE_THRESHOLD) {
      const [currentHero] = await db
        .select({ id: schema.entityContributions.id, aestheticScore: schema.entityContributions.aestheticScore })
        .from(schema.entityContributions)
        .where(
          and(
            eq(schema.entityContributions.entityType, input.entityType),
            eq(schema.entityContributions.entityId, input.entityId),
            eq(schema.entityContributions.isHeroCover, true),
          ),
        );

      if (!currentHero || evalResult.aestheticScore > currentHero.aestheticScore) {
        if (currentHero) {
          await db
            .update(schema.entityContributions)
            .set({ isHeroCover: false })
            .where(eq(schema.entityContributions.id, currentHero.id));
        }
        isHeroCover = true;
        moderationStatus = "featured";
        pointsGranted = FEATURED_SHOT_POINTS;
        rewardType = "featured_shot";

        await db
          .update(schema.users)
          .set({
            featuredShotCount: sql`${schema.users.featuredShotCount} + 1`,
            updatedAt: new Date(),
          })
          .where(eq(schema.users.id, input.userId));
      }
    }
  }

  const [updated] = await db
    .update(schema.entityContributions)
    .set({
      moderationStatus,
      rejectionReason: passed ? null : evalResult.reason,
      aestheticScore: evalResult.aestheticScore,
      isHeroCover,
      reviewedAt: new Date(),
    })
    .where(eq(schema.entityContributions.id, contributionId))
    .returning();

  if (passed && rewardType && pointsGranted > 0) {
    await db.insert(schema.userRewardsLedger).values({
      id: `rew_${randomUUID()}`,
      userId: input.userId,
      contributionId,
      pointsDelta: pointsGranted,
      reason:
        rewardType === "featured_shot"
          ? `Featured Shot (${evalResult.aestheticScore}/10) promoted on ${input.entityName}`
          : `Verified upload (${evalResult.aestheticScore}/10) for ${input.entityName}`,
      rewardType,
    });
  }

  const remainingToday = Math.max(0, DAILY_UPLOAD_CAP - (uploadsToday + 1));

  return {
    ok: true as const,
    contribution: updated,
    evaluation: evalResult,
    pointsGranted,
    promotedToHero: isHeroCover,
    remainingToday,
  };
}

/** Return the winning promoted hero photo for each entity of a given type. */
export async function listPromotedCovers(
  db: NodePgDatabase<typeof schema>,
  entityType: "place" | "food" | "stay",
): Promise<Record<string, PromotedCover>> {
  const rows = await db
    .select()
    .from(schema.entityContributions)
    .where(
      and(
        eq(schema.entityContributions.entityType, entityType),
        eq(schema.entityContributions.isHeroCover, true),
      ),
    );

  const map: Record<string, PromotedCover> = {};
  for (const row of rows) {
    map[row.entityId] = {
      contributionId: row.id,
      entityType: row.entityType,
      entityId: row.entityId,
      photoUrl: row.photoUrl,
      authorHandle: row.authorHandle,
      aestheticScore: row.aestheticScore,
      tip: row.tip,
      vibeTag: row.vibeTag,
    };
  }
  return map;
}

/** Fetch approved & featured community contributions for a specific Place, Food, or Stay. */
export async function listEntityContributions(
  db: NodePgDatabase<typeof schema>,
  entityType: "place" | "food" | "stay",
  entityId: string,
) {
  return db
    .select()
    .from(schema.entityContributions)
    .where(
      and(
        eq(schema.entityContributions.entityType, entityType),
        eq(schema.entityContributions.entityId, entityId),
        sql`${schema.entityContributions.moderationStatus} IN ('approved','featured')`,
      ),
    )
    .orderBy(
      desc(schema.entityContributions.isHeroCover),
      desc(schema.entityContributions.aestheticScore),
      desc(schema.entityContributions.createdAt),
    );
}

/** Compute live Explorer Points balance, quotas, badges, and immutable ledger for a user. */
export async function getRewardsWallet(
  db: NodePgDatabase<typeof schema>,
  userId: string,
) {
  const [[userRow], [{ balance }], ledger, uploadsToday] = await Promise.all([
    db.select().from(schema.users).where(eq(schema.users.id, userId)),
    db
      .select({ balance: sql<number>`COALESCE(SUM(${schema.userRewardsLedger.pointsDelta}), 0)` })
      .from(schema.userRewardsLedger)
      .where(eq(schema.userRewardsLedger.userId, userId)),
    db
      .select()
      .from(schema.userRewardsLedger)
      .where(eq(schema.userRewardsLedger.userId, userId))
      .orderBy(desc(schema.userRewardsLedger.createdAt))
      .limit(50),
    getUserUploadsTodayCount(db, userId),
  ]);

  return {
    balance: Number(balance ?? 0),
    uploadsToday,
    remainingToday: Math.max(0, DAILY_UPLOAD_CAP - uploadsToday),
    dailyCap: DAILY_UPLOAD_CAP,
    localGuideBadge: Boolean(userRow?.localGuideBadge),
    featuredShotCount: Number(userRow?.featuredShotCount ?? 0),
    proExpiresAt: userRow?.proExpiresAt ? userRow.proExpiresAt.toISOString() : null,
    plan: userRow?.plan ?? "free",
    ledger,
  };
}

/** Redeem Explorer Points for Pro days, Local Guide badge, or Partner Café Voucher. */
export async function redeemMilestoneReward(
  db: NodePgDatabase<typeof schema>,
  userId: string,
  rewardId: MilestoneRewardId,
) {
  const reward = MILESTONE_REWARDS[rewardId];
  const wallet = await getRewardsWallet(db, userId);

  if (wallet.balance < reward.cost) {
    return {
      ok: false as const,
      status: 400,
      error: `Not enough Explorer Points. Need ${reward.cost} pts (you have ${wallet.balance} pts).`,
    };
  }

  const voucherCode =
    rewardId === "partner_voucher"
      ? `WF-CHAI-${randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase()}`
      : null;

  await db.insert(schema.userRewardsLedger).values({
    id: `rew_${randomUUID()}`,
    userId,
    contributionId: null,
    pointsDelta: -reward.cost,
    reason: `Redeemed: ${reward.title}`,
    rewardType: rewardId,
    voucherCode,
  });

  if (reward.daysToAdd > 0) {
    const base = wallet.proExpiresAt && new Date(wallet.proExpiresAt) > new Date()
      ? new Date(wallet.proExpiresAt)
      : new Date();
    const nextExpiry = new Date(base.getTime() + reward.daysToAdd * 24 * 60 * 60 * 1000);

    await db
      .update(schema.users)
      .set({
        plan: "pro",
        proExpiresAt: nextExpiry,
        localGuideBadge: rewardId === "pro_30d" ? true : wallet.localGuideBadge,
        updatedAt: new Date(),
      })
      .where(eq(schema.users.id, userId));
  }

  const nextWallet = await getRewardsWallet(db, userId);
  return {
    ok: true as const,
    reward: { id: rewardId, title: reward.title, voucherCode },
    wallet: nextWallet,
  };
}
