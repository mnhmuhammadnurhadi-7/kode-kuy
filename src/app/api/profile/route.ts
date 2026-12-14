import { NextResponse } from "next/server";
import { getDatabase } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export const runtime = "nodejs";

export async function PATCH(request: Request) {
  const user = await getSessionUser(request).catch(() => null);
  if (!user) return NextResponse.json({ error: "Silakan masuk untuk mengubah profil." }, { status: 401 });

  let body: { username?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Data profil tidak terbaca." }, { status: 400 });
  }

  const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    return NextResponse.json({ error: "Username harus 3–20 karakter: huruf, angka, atau garis bawah." }, { status: 400 });
  }

  try {
    const updated = await getDatabase().user.update({
      where: { id: user.id },
      data: { username },
      select: { id: true, username: true, email: true },
    });
    return NextResponse.json({ user: updated });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "Username sudah dipakai. Pilih username lain." }, { status: 409 });
    }
    return NextResponse.json({ error: "Perubahan profil belum dapat disimpan." }, { status: 503 });
  }
}
