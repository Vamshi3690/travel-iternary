import { afterAll, describe, expect, it } from "vitest";
import { closeDb, initDb } from "@/server/db";
import { deleteClerkUser, upsertClerkUser } from "@/server/auth/user-sync";
import {
  getRewardsWallet,
  listPromotedCovers,
  redeemMilestoneReward,
  submitAndModerateContribution,
} from "@/server/db/repositories/ugc-repository";
import { randomUUID } from "node:crypto";

const fp = (seed: string) => seed.padEnd(32, "0").slice(0, 32);

describe("UGC photo, moderation & rewards flywheel", () => {
  it("enforces ownership checkbox, duplicate fingerprint, 5/day cap, hero promotion, and reward redemption", async () => {
    const db = await initDb();
    const userId = `user_ugc_test_${randomUUID().slice(0, 8)}`;

    await upsertClerkUser(db, {
      id: userId,
      email: `${userId}@example.com`,
      firstName: "Meera",
      lastName: "Nair",
      imageUrl: null,
      emailVerified: true,
    });

    // 1. Missing ownership checkbox -> 400
    const noLicense = await submitAndModerateContribution(db, {
      userId,
      authorHandle: "meera_nair",
      entityType: "place",
      entityId: "HYD001",
      entityName: "Charminar",
      photoUrl: "https://media.example.com/1.jpg",
      fileFingerprint: fp("1111aaaa"),
      tip: "Arrive right at sunrise for golden light!",
      vibeTag: "Golden Hour",
      licenseAccepted: false,
      width: 1200,
      height: 900,
      byteSize: 120_000,
    });
    expect(noLicense.ok).toBe(false);
    if (!noLicense.ok) expect(noLicense.status).toBe(400);

    // 2. High-quality shot (>= 8.0) -> auto-promoted to Hero Cover + 50 pts!
    const featured = await submitAndModerateContribution(db, {
      userId,
      authorHandle: "meera_nair",
      entityType: "place",
      entityId: "HYD001",
      entityName: "Charminar",
      photoUrl: "https://media.example.com/charminar-hero.jpg",
      fileFingerprint: fp("2222bbbb"),
      tip: "Go before 8 AM for golden light and empty arches.",
      vibeTag: "Golden Hour",
      licenseAccepted: true,
      width: 1600,
      height: 1200,
      byteSize: 250_000,
    });
    expect(featured.ok).toBe(true);
    if (featured.ok) {
      expect(featured.promotedToHero).toBe(true);
      expect(featured.pointsGranted).toBe(50);
      expect(featured.contribution.moderationStatus).toBe("featured");
    }

    const covers = await listPromotedCovers(db, "place");
    expect(covers.HYD001?.authorHandle).toBe("meera_nair");

    // 3. Duplicate fingerprint -> 409
    const dup = await submitAndModerateContribution(db, {
      userId,
      authorHandle: "meera_nair",
      entityType: "place",
      entityId: "HYD001",
      entityName: "Charminar",
      photoUrl: "https://media.example.com/dup.jpg",
      fileFingerprint: fp("2222bbbb"),
      tip: "Trying to upload same photo twice.",
      vibeTag: "Local Tip",
      licenseAccepted: true,
      width: 1200,
      height: 900,
    });
    expect(dup.ok).toBe(false);
    if (!dup.ok) expect(dup.status).toBe(409);

    // 4. Upload 4 more to hit 5/day cap
    for (let i = 0; i < 4; i++) {
      const res = await submitAndModerateContribution(db, {
        userId,
        authorHandle: "meera_nair",
        entityType: "food",
        entityId: `HYD_F0${i + 1}`,
        entityName: `Cafe ${i + 1}`,
        photoUrl: `https://media.example.com/cafe-${i}.jpg`,
        fileFingerprint: fp(`3333cccc${i}`),
        tip: "Order the Irani chai fresh off the kettle.",
        vibeTag: "Must-Order Dish",
        licenseAccepted: true,
        width: 1200,
        height: 900,
        byteSize: 90_000,
      });
      expect(res.ok).toBe(true);
    }

    // 5. 6th upload inside 24h -> 429 daily cap
    const capped = await submitAndModerateContribution(db, {
      userId,
      authorHandle: "meera_nair",
      entityType: "food",
      entityId: "HYD_F09",
      entityName: "Cafe 9",
      photoUrl: "https://media.example.com/cafe-9.jpg",
      fileFingerprint: fp("4444dddd"),
      tip: "Sixth upload today should be blocked.",
      vibeTag: "Budget Gem",
      licenseAccepted: true,
      width: 1200,
      height: 900,
    });
    expect(capped.ok).toBe(false);
    if (!capped.ok) expect(capped.status).toBe(429);

    // 6. Verify Explorer Points wallet balance (5 featured * 50 = 250 pts!) & redeem 7 Days Pro!
    const walletBefore = await getRewardsWallet(db, userId);
    expect(walletBefore.balance).toBe(250);
    expect(walletBefore.remainingToday).toBe(0);

    const redeemed = await redeemMilestoneReward(db, userId, "pro_7d");
    expect(redeemed.ok).toBe(true);
    if (redeemed.ok) {
      expect(redeemed.wallet.balance).toBe(0);
      expect(redeemed.wallet.plan).toBe("pro");
      expect(redeemed.wallet.proExpiresAt).not.toBeNull();
    }

    // 7. Redeeming again with 0 pts fails cleanly
    const broke = await redeemMilestoneReward(db, userId, "pro_7d");
    expect(broke.ok).toBe(false);

    await deleteClerkUser(db, userId);
  });
});

afterAll(async () => {
  await closeDb();
});
