import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getOrSyncCurrentUser } from "@/server/auth/user-sync";
import { getDb } from "@/server/db";
import { redeemMilestoneReward } from "@/server/db/repositories/ugc-repository";

export const runtime = "nodejs";

const redeemSchema = z.object({
  rewardId: z.enum(["pro_7d", "pro_30d", "partner_voucher"]),
});

export async function POST(req: Request) {
  const { isAuthenticated } = await auth();
  if (!isAuthenticated) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await getOrSyncCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "User record unavailable" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = redeemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid reward selection" }, { status: 400 });
  }

  const db = await getDb();
  const result = await redeemMilestoneReward(db, user.id, parsed.data.rewardId);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result);
}
