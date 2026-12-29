import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { randomUUID } from "node:crypto";
import { getDb } from "@/server/db";
import * as schema from "@/server/db/schema";
import { getStayById, type AffiliateProvider } from "@/lib/stays-catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isProvider(value: string | null): value is AffiliateProvider {
  return value === "booking" || value === "agoda" || value === "hostelworld";
}

function appendDatesAndAffiliate(
  baseUrl: string,
  provider: AffiliateProvider,
  checkIn: string | null,
  checkOut: string | null,
): string {
  const url = new URL(baseUrl);
  const bookingAid = process.env.BOOKING_AFFILIATE_AID;
  const agodaCid = process.env.AGODA_AFFILIATE_CID;

  if (provider === "booking") {
    if (bookingAid) url.searchParams.set("aid", bookingAid);
    if (checkIn) url.searchParams.set("checkin", checkIn);
    if (checkOut) url.searchParams.set("checkout", checkOut);
  } else if (provider === "agoda") {
    if (agodaCid) url.searchParams.set("cid", agodaCid);
    if (checkIn) url.searchParams.set("checkIn", checkIn);
    if (checkOut) url.searchParams.set("checkOut", checkOut);
  } else {
    if (checkIn) url.searchParams.set("dateFrom", checkIn);
    if (checkOut) url.searchParams.set("dateTo", checkOut);
  }
  return url.toString();
}

export async function GET(
  request: Request,
  context: { params: Promise<{ stayId: string }> },
) {
  const { stayId } = await context.params;
  const stay = getStayById(stayId);
  if (!stay) {
    return NextResponse.json({ error: "Stay not found" }, { status: 404 });
  }

  const reqUrl = new URL(request.url);
  const rawProvider = reqUrl.searchParams.get("provider");
  const provider: AffiliateProvider = isProvider(rawProvider)
    ? rawProvider
    : stay.hostelworldAffiliateUrl
      ? "hostelworld"
      : "booking";

  const checkIn = reqUrl.searchParams.get("checkin");
  const checkOut = reqUrl.searchParams.get("checkout");

  const rawTarget =
    provider === "agoda"
      ? stay.agodaAffiliateUrl
      : provider === "hostelworld"
        ? (stay.hostelworldAffiliateUrl ?? stay.bookingAffiliateUrl)
        : stay.bookingAffiliateUrl;

  const destination = appendDatesAndAffiliate(rawTarget, provider, checkIn, checkOut);

  // Best-effort analytics log into affiliate_clicks (never blocks traveler redirect if DB is offline).
  try {
    let userId: string | null = null;
    try {
      const session = await auth();
      userId = session.userId ?? null;
    } catch {
      userId = null;
    }
    const db = await getDb();
    await db
      .insert(schema.affiliateClicks)
      .values({
        id: `ac_${randomUUID()}`,
        userId,
        stayId: stay.id,
        provider,
        checkInDate: checkIn,
        checkOutDate: checkOut,
      })
      .onConflictDoNothing();
  } catch {
    // Non-blocking: still redirect cleanly even if DB row doesn't exist yet or DNS is unreachable.
  }

  return NextResponse.redirect(destination, { status: 302 });
}
