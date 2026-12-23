import { afterAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { closeDb, initDb, schema } from "@/server/db";
import { deleteClerkUser, upsertClerkUser } from "@/server/auth/user-sync";
import {
  computeVerifiedTrip,
  getPublicTravelogueBySlug,
  incrementTravelogueClone,
  listPublicTravelogues,
  slugifyTravelogue,
} from "@/server/db/repositories/travelogue-repository";

describe("travelogue flywheel repository", () => {
  it("computes verified badge only when linked to stops and tags", () => {
    expect(
      computeVerifiedTrip({
        tripSnapshot: { stops: [{ placeId: "HYD_P01", day: 1 }] },
        tags: [{ id: "HYD_P01", label: "Charminar", type: "place" }],
      }),
    ).toBe(true);

    expect(
      computeVerifiedTrip({
        tripSnapshot: { stops: [] },
        tags: [{ id: "HYD_P01", label: "Charminar", type: "place" }],
      }),
    ).toBe(false);

    expect(
      computeVerifiedTrip({
        tripSnapshot: { stops: [{ placeId: "HYD_P01", day: 1 }] },
        tags: [],
      }),
    ).toBe(false);
  });

  it("keeps private vault notes hidden while exposing public travelogues and tracking clones", async () => {
    const db = await initDb();
    const userId = "user_travelogue_test_1";
    const privateId = "diary_private_test_1";
    const publicId = "diary_public_test_1";
    const publicSlug = slugifyTravelogue("Old City Morning Walk", publicId);

    await upsertClerkUser(db, {
      id: userId,
      email: "storyteller@example.com",
      firstName: "Ananya",
      lastName: "M.",
      imageUrl: null,
      emailVerified: true,
    });

    await db.insert(schema.diaryEntries).values([
      {
        id: privateId,
        userId,
        title: "Private Passport Notes",
        body: "Keep this locked inside the vault.",
        city: "Hyderabad",
        entryDate: "2026-12-20",
        phase: "before",
        slug: slugifyTravelogue("Private Passport Notes", privateId),
        isPublic: false,
      },
      {
        id: publicId,
        userId,
        title: "Old City Morning Walk",
        body: "Started at Charminar before the crowds.",
        city: "Hyderabad",
        entryDate: "2026-12-22",
        phase: "after",
        authorName: "Ananya M.",
        slug: publicSlug,
        tagsJson: [{ id: "HYD_P01", label: "Charminar", type: "place" }],
        tripSnapshotJson: {
          name: "Weekend in Hyderabad",
          startDate: "2026-12-20",
          dayCount: 2,
          stops: [{ placeId: "HYD_P01", day: 1 }],
        },
        isPublic: true,
        verifiedTrip: true,
        publishedAt: new Date(),
      },
    ]);

    const gallery = await listPublicTravelogues(db, 20);
    expect(gallery.some((s) => s.id === publicId)).toBe(true);
    expect(gallery.some((s) => s.id === privateId)).toBe(false);

    const hidden = await getPublicTravelogueBySlug(
      db,
      slugifyTravelogue("Private Passport Notes", privateId),
    );
    expect(hidden).toBeNull();

    const story = await getPublicTravelogueBySlug(db, publicSlug);
    expect(story?.verifiedTrip).toBe(true);
    expect(story?.phase).toBe("after");
    expect(story?.cloneCount).toBe(0);

    const cloned = await incrementTravelogueClone(db, publicSlug);
    expect(cloned?.cloneCount).toBe(1);

    await db.delete(schema.diaryEntries).where(eq(schema.diaryEntries.userId, userId));
    await deleteClerkUser(db, userId);
  });
});

afterAll(async () => {
  await closeDb();
});
