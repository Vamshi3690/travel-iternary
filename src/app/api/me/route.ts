import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { getOrSyncCurrentUser } from "@/server/auth/user-sync";

export const runtime = "nodejs";

export async function GET() {
  const { isAuthenticated } = await auth();
  if (!isAuthenticated) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await getOrSyncCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "User record unavailable" }, { status: 404 });
  }

  return NextResponse.json({ user });
}
