import { NextResponse } from "next/server";
import { getDatabase } from "@/lib/db";
import { HEART_CAP, refreshHearts, serializeProgress } from "@/lib/account";
import { getSessionUser } from "@/lib/session";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!user) return NextResponse.json({ authenticated: false }, { status: 401 });

    const prisma = getDatabase();
    const [progress, completions] = await Promise.all([
      prisma.userProgress.findUnique({ where: { userId: user.id } }),
      prisma.lessonCompletion.findMany({ where: { userId: user.id }, select: { lessonId: true } }),
    ]);
    if (!progress) return NextResponse.json({ error: "Progres akun belum tersedia." }, { status: 503 });

    const refreshed = refreshHearts(progress.hearts, progress.heartUpdatedAt, new Date());
    const current = refreshed.hearts === progress.hearts && refreshed.heartUpdatedAt === progress.heartUpdatedAt
      ? progress
      : await prisma.userProgress.update({
        where: { userId: user.id },
        data: { hearts: refreshed.hearts, heartUpdatedAt: refreshed.heartUpdatedAt },
      });

    return NextResponse.json({
      authenticated: true,
      user: { id: user.id, username: user.username, email: user.email },
      progress: { ...serializeProgress(current, completions.map((item) => item.lessonId)), heartCap: HEART_CAP },
    });
  } catch {
    return NextResponse.json({ error: "Sesi belum dapat dimuat. Periksa koneksi database." }, { status: 503 });
  }
}
