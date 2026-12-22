import { afterAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { closeDb, initDb, schema } from "@/server/db";
import { deleteClerkUser, toPublicUser, upsertClerkUser } from "@/server/auth/user-sync";

describe("Clerk user sync", () => {
  it("upserts a Clerk user idempotently without a password hash", async () => {
    const db = await initDb();
    const testId = "user_test_clerk_sync_1";

    const created = await upsertClerkUser(db, {
      id: testId,
      email: "traveler-sync@example.com",
      firstName: "Asha",
      lastName: "Rao",
      imageUrl: "https://example.com/avatar1.png",
      emailVerified: false,
    });

    expect(created.id).toBe(testId);
    expect(created.passwordHash).toBeNull();
    expect(created.role).toBe("traveler");
    expect(created.emailVerified).toBe(false);

    const updated = await upsertClerkUser(db, {
      id: testId,
      email: "traveler-sync-updated@example.com",
      firstName: "Asha",
      lastName: "K.",
      imageUrl: "https://example.com/avatar2.png",
      emailVerified: true,
    });

    expect(updated.id).toBe(testId);
    expect(updated.email).toBe("traveler-sync-updated@example.com");
    expect(updated.lastName).toBe("K.");
    expect(updated.emailVerified).toBe(true);

    const publicUser = toPublicUser(updated);
    expect("passwordHash" in publicUser).toBe(false);

    await deleteClerkUser(db, testId);
  });

  it("clears dependent records before deleting a Clerk user", async () => {
    const db = await initDb();
    const testId = "user_test_clerk_sync_2";
    const tripId = "trip_test_clerk_sync_2";
    const savedId = "saved_test_clerk_sync_2";

    await upsertClerkUser(db, {
      id: testId,
      email: "traveler-delete@example.com",
      firstName: "Vikram",
      lastName: null,
      imageUrl: null,
      emailVerified: true,
    });

    await db.insert(schema.saved).values({
      id: savedId,
      userId: testId,
      spotId: "spot-charminar",
    });

    await db.insert(schema.trips).values({
      id: tripId,
      userId: testId,
      title: "Weekend Plan",
      shareToken: `share-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    });

    await deleteClerkUser(db, testId);

    const [deletedUser] = await db.select().from(schema.users).where(eq(schema.users.id, testId));
    const [deletedSaved] = await db.select().from(schema.saved).where(eq(schema.saved.id, savedId));
    const [orphanedTrip] = await db.select().from(schema.trips).where(eq(schema.trips.id, tripId));

    expect(deletedUser).toBeUndefined();
    expect(deletedSaved).toBeUndefined();
    expect(orphanedTrip?.userId).toBeNull();

    await db.delete(schema.trips).where(eq(schema.trips.id, tripId));
  });
});

afterAll(async () => {
  await closeDb();
});
