import { verifyWebhook } from "@clerk/nextjs/webhooks";
import { NextRequest } from "next/server";
import { getDb } from "@/server/db";
import { deleteClerkUser, upsertClerkUser } from "@/server/auth/user-sync";
import { logger } from "@/server/lib/logger";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  let evt;
  try {
    evt = await verifyWebhook(req);
  } catch (err) {
    logger.warn({ err }, "clerk webhook verification failed");
    return new Response("Verification failed", { status: 400 });
  }

  try {
    const db = await getDb();

    if (evt.type === "user.created" || evt.type === "user.updated") {
      const {
        id,
        email_addresses,
        primary_email_address_id,
        first_name,
        last_name,
        image_url,
      } = evt.data;

      const primaryEmail =
        email_addresses.find((addr) => addr.id === primary_email_address_id) ??
        email_addresses[0];

      if (!primaryEmail?.email_address) {
        logger.warn({ clerkUserId: id, type: evt.type }, "clerk webhook user missing email");
        return new Response("OK", { status: 200 });
      }

      await upsertClerkUser(db, {
        id,
        email: primaryEmail.email_address,
        firstName: first_name ?? null,
        lastName: last_name ?? null,
        imageUrl: image_url ?? null,
        emailVerified: primaryEmail.verification?.status === "verified",
      });

      logger.info({ clerkUserId: id, type: evt.type }, "synced clerk user to database");
    } else if (evt.type === "user.deleted") {
      const { id } = evt.data;
      if (id) {
        await deleteClerkUser(db, id);
        logger.info({ clerkUserId: id }, "deleted clerk user from database");
      }
    }

    return new Response("OK", { status: 200 });
  } catch (err) {
    logger.error({ err, type: evt.type }, "failed to process clerk webhook");
    return new Response("Internal error", { status: 500 });
  }
}
