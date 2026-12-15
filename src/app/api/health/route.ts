import { NextResponse } from "next/server";
import { initDb, verifyConnection } from "@/server/db";

export const runtime = "nodejs";

export async function GET() {
  try {
    const db = await initDb();
    const ok = await verifyConnection(db);
    return NextResponse.json({
      status: ok ? "ok" : "degraded",
      service: "wayfound-guides",
      time: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      { status: "error", error: error instanceof Error ? error.message : String(error) },
      { status: 503 },
    );
  }
}
