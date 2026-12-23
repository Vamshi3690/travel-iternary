import { auth, currentUser } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { getDb, schema } from "@/server/db";
import { env } from "@/server/lib/env";

export type ClerkUserInput = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  imageUrl: string | null;
  emailVerified: boolean;
};

export type PublicUser = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  homeCity: string | null;
  imageUrl: string | null;
  role: "traveler" | "creator" | "business_owner" | "moderator" | "admin";
  plan: "free" | "pro";
  preferencesJson: Record<string, unknown> | null;
  emailVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export function toPublicUser(row: typeof schema.users.$inferSelect): PublicUser {
  return {
    id: row.id,
    email: row.email,
    firstName: row.firstName,
    lastName: row.lastName,
    username: row.username,
    homeCity: row.homeCity,
    imageUrl: row.imageUrl,
    role: row.role,
    plan: row.plan,
    preferencesJson: row.preferencesJson ?? null,
    emailVerified: row.emailVerified,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** Idempotently insert or update a Clerk user in Postgres/Neon. */
export async function upsertClerkUser(
  db: NodePgDatabase<typeof schema>,
  input: ClerkUserInput,
): Promise<typeof schema.users.$inferSelect> {
  const now = new Date();
  const [user] = await db
    .insert(schema.users)
    .values({
      id: input.id,
      email: input.email,
      passwordHash: null,
      firstName: input.firstName,
      lastName: input.lastName,
      imageUrl: input.imageUrl,
      emailVerified: input.emailVerified,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: schema.users.id,
      set: {
        email: input.email,
        firstName: input.firstName,
        lastName: input.lastName,
        imageUrl: input.imageUrl,
        emailVerified: input.emailVerified,
        updatedAt: now,
      },
    })
    .returning();

  return user;
}

/** Delete a Clerk user and safely clear/remove dependent foreign-key rows. */
export async function deleteClerkUser(
  db: NodePgDatabase<typeof schema>,
  clerkUserId: string,
): Promise<void> {
  const runCleanup = async (executor: Pick<NodePgDatabase<typeof schema>, "delete" | "update">) => {
    await executor.delete(schema.userRewardsLedger).where(eq(schema.userRewardsLedger.userId, clerkUserId));
    await executor.delete(schema.entityContributions).where(eq(schema.entityContributions.userId, clerkUserId));
    await executor.delete(schema.diaryEntries).where(eq(schema.diaryEntries.userId, clerkUserId));
    await executor.delete(schema.saved).where(eq(schema.saved.userId, clerkUserId));
    await executor.update(schema.reviews).set({ userId: null }).where(eq(schema.reviews.userId, clerkUserId));
    await executor.update(schema.photos).set({ uploaderId: null }).where(eq(schema.photos.uploaderId, clerkUserId));
    await executor.update(schema.reminders).set({ userId: null }).where(eq(schema.reminders.userId, clerkUserId));
    await executor.update(schema.trips).set({ userId: null }).where(eq(schema.trips.userId, clerkUserId));
    await executor.update(schema.reports).set({ reporterId: null }).where(eq(schema.reports.reporterId, clerkUserId));
    await executor.update(schema.auditLog).set({ actorId: null }).where(eq(schema.auditLog.actorId, clerkUserId));
    await executor.delete(schema.users).where(eq(schema.users.id, clerkUserId));
  };

  if (env().DATABASE_URL) {
    await db.transaction(async (tx) => runCleanup(tx));
  } else {
    await runCleanup(db);
  }
}

/**
 * Resolve the currently signed-in Clerk user and ensure they exist in Neon Postgres.
 * Returns null if the request is unauthenticated or lacks a primary email address.
 */
export async function getOrSyncCurrentUser(): Promise<PublicUser | null> {
  const { isAuthenticated, userId } = await auth();
  if (!isAuthenticated || !userId) return null;

  const clerkUser = await currentUser();
  if (!clerkUser) return null;

  const primaryEmail =
    clerkUser.emailAddresses.find((addr) => addr.id === clerkUser.primaryEmailAddressId) ??
    clerkUser.emailAddresses[0];
  if (!primaryEmail?.emailAddress) return null;

  const db = await getDb();
  const row = await upsertClerkUser(db, {
    id: clerkUser.id,
    email: primaryEmail.emailAddress,
    firstName: clerkUser.firstName ?? null,
    lastName: clerkUser.lastName ?? null,
    imageUrl: clerkUser.imageUrl ?? null,
    emailVerified: primaryEmail.verification?.status === "verified",
  });

  return toPublicUser(row);
}
