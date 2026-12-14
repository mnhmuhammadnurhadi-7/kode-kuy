import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { getDatabase } from "@/lib/db";
import { createSessionToken, hashSessionToken, SESSION_DURATION_SECONDS, SESSION_COOKIE, sessionCookieOptions } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: { email?: unknown; password?: unknown; username?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Data pendaftaran tidak terbaca." }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    return NextResponse.json({ error: "Username harus 3–20 karakter: huruf, angka, atau garis bawah." }, { status: 400 });
  }
  if (email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Masukkan alamat email dengan format yang benar." }, { status: 400 });
  }
  if (password.length < 8 || password.length > 72) {
    return NextResponse.json({ error: "Kata sandi harus berisi 8–72 karakter." }, { status: 400 });
  }

  try {
    const prisma = getDatabase();
    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) return NextResponse.json({ error: "Email sudah terdaftar. Silakan masuk." }, { status: 409 });
    const existingUsername = await prisma.user.findUnique({ where: { username }, select: { id: true } });
    if (existingUsername) return NextResponse.json({ error: "Username sudah dipakai. Pilih username lain." }, { status: 409 });
    const passwordHash = await hash(password, 12);
    const token = createSessionToken();
    const expiresAt = new Date(Date.now() + SESSION_DURATION_SECONDS * 1000);
    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email,
          passwordHash,
          username,
          progress: { create: {} },
          sessions: { create: { tokenHash: hashSessionToken(token), expiresAt } },
        },
        select: { id: true, username: true, email: true },
      });
      return created;
    });

    const response = NextResponse.json({ user }, { status: 201 });
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    return response;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "Email atau username sudah digunakan." }, { status: 409 });
    }
    return NextResponse.json({ error: "Pendaftaran belum dapat diproses. Coba lagi sebentar." }, { status: 503 });
  }
}
