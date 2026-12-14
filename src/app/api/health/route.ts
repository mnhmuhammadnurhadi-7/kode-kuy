import { NextResponse } from "next/server";
import { getDatabase } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ status: "degraded", database: "not-configured" }, { status: 503 });
  }
  try {
    await getDatabase().$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ready", database: "connected" });
  } catch {
    return NextResponse.json({ status: "degraded", database: "unreachable" }, { status: 503 });
  }
}
