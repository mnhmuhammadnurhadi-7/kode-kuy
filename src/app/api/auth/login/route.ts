import { compare } from "bcryptjs";
import { NextResponse } from "next/server";
import { getDatabase } from "@/lib/db";
import { createSessionToken, hashSessionToken, SESSION_DURATION_SECONDS, SESSION_COOKIE, sessionCookieOptions } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: { email?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Data masuk tidak terbaca." }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || email.length > 320 || !password || password.length > 72) {
    return NextResponse.json({ error: "Email atau kata sandi belum benar." }, { status: 401 });
  }

  try {
    const prisma = getDatabase();
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !await compare(password, user.passwordHash)) {
      return NextResponse.json({ error: "Email atau kata sandi belum benar." }, { status: 401 });
    }

    const token = createSessionToken();
    await prisma.session.create({
      data: {
        tokenHash: hashSessionToken(token),
        userId: user.id,
        expiresAt: new Date(Date.now() + SESSION_DURATION_SECONDS * 1000),
      },
    });
    const response = NextResponse.json({ user: { id: user.id, username: user.username, email: user.email } });
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    return response;
  } catch {
    return NextResponse.json({ error: "Layanan masuk belum dapat dihubungi." }, { status: 503 });
  }
}
