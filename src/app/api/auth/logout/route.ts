import { NextResponse } from "next/server";
import { getDatabase } from "@/lib/db";
import { getSessionToken, hashSessionToken, SESSION_COOKIE, sessionCookieOptions } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const token = getSessionToken(request);
  try {
    if (token) {
      await getDatabase().session.deleteMany({ where: { tokenHash: hashSessionToken(token) } });
    }
    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions(), maxAge: 0 });
    return response;
  } catch {
    return NextResponse.json({ error: "Belum dapat keluar. Coba lagi." }, { status: 503 });
  }
}
