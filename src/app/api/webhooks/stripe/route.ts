import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getDb, schema } from "@/server/db";
import { env } from "@/server/lib/env";
import { logger } from "@/server/lib/logger";

export const runtime = "nodejs";

function planForSubscriptionStatus(status: Stripe.Subscription.Status): "free" | "pro" {
  return status === "active" || status === "trialing" ? "pro" : "free";
}

export async function POST(req: Request) {
  const secretKey = env().STRIPE_SECRET_KEY;
  const webhookSecret = env().STRIPE_WEBHOOK_SECRET;

  if (!secretKey || !webhookSecret) {
    return NextResponse.json(
      { error: "Stripe webhooks are not configured yet." },
      { status: 503 },
    );
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing stripe-signature header" }, { status: 400 });
  }

  const stripe = new Stripe(secretKey);
  const rawBody = await req.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    logger.warn({ err }, "stripe webhook signature verification failed");
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    const db = await getDb();
    const now = new Date();

    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      const clerkUserId = session.client_reference_id ?? session.metadata?.clerkUserId;
      const customerId = typeof session.customer === "string" ? session.customer : null;
      const subscriptionId =
        typeof session.subscription === "string" ? session.subscription : null;

      if (clerkUserId) {
        await db
          .update(schema.users)
          .set({
            plan: "pro",
            stripeCustomerId: customerId,
            stripeSubscriptionId: subscriptionId,
            updatedAt: now,
          })
          .where(eq(schema.users.id, clerkUserId));
        logger.info({ clerkUserId, subscriptionId }, "upgraded user plan to pro");
      }
    } else if (
      event.type === "customer.subscription.created" ||
      event.type === "customer.subscription.updated"
    ) {
      const subscription = event.data.object;
      const customerId =
        typeof subscription.customer === "string" ? subscription.customer : null;
      const plan = planForSubscriptionStatus(subscription.status);
      const clerkUserId = subscription.metadata?.clerkUserId;

      if (clerkUserId) {
        await db
          .update(schema.users)
          .set({
            plan,
            stripeCustomerId: customerId,
            stripeSubscriptionId: subscription.id,
            updatedAt: now,
          })
          .where(eq(schema.users.id, clerkUserId));
      } else if (customerId) {
        await db
          .update(schema.users)
          .set({
            plan,
            stripeSubscriptionId: subscription.id,
            updatedAt: now,
          })
          .where(eq(schema.users.stripeCustomerId, customerId));
      }
      logger.info({ customerId, subscriptionId: subscription.id, plan }, "synced stripe subscription");
    } else if (event.type === "customer.subscription.deleted") {
      const subscription = event.data.object;
      const customerId =
        typeof subscription.customer === "string" ? subscription.customer : null;

      if (customerId) {
        await db
          .update(schema.users)
          .set({
            plan: "free",
            stripeSubscriptionId: null,
            updatedAt: now,
          })
          .where(eq(schema.users.stripeCustomerId, customerId));
      } else {
        await db
          .update(schema.users)
          .set({
            plan: "free",
            stripeSubscriptionId: null,
            updatedAt: now,
          })
          .where(eq(schema.users.stripeSubscriptionId, subscription.id));
      }
      logger.info({ subscriptionId: subscription.id }, "downgraded user plan to free");
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    logger.error({ err, type: event.type }, "failed to process stripe webhook");
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
