import { Prisma } from "@prisma/client";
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
    const result = await prisma.$transaction(async (tx) => {
      const [progress, completions] = await Promise.all([
        tx.userProgress.findUnique({ where: { userId: user.id } }),
        tx.lessonCompletion.findMany({ where: { userId: user.id }, select: { lessonId: true } }),
      ]);
      if (!progress) return null;
      const refreshed = refreshHearts(progress.hearts, progress.heartUpdatedAt, new Date());
      const unchanged = refreshed.hearts === progress.hearts && refreshed.heartUpdatedAt?.getTime() === progress.heartUpdatedAt?.getTime();
      const current = unchanged
        ? progress
        : await tx.userProgress.update({
          where: { userId: user.id },
          data: { hearts: refreshed.hearts, heartUpdatedAt: refreshed.heartUpdatedAt },
        });
      return { progress: current, completedLessons: completions.map((item) => item.lessonId) };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (!result) return NextResponse.json({ error: "Progres akun belum tersedia." }, { status: 503 });

    return NextResponse.json({
      authenticated: true,
      user: { id: user.id, username: user.username, email: user.email },
      progress: { ...serializeProgress(result.progress, result.completedLessons), heartCap: HEART_CAP },
    });
  } catch {
    return NextResponse.json({ error: "Sesi belum dapat dimuat. Periksa koneksi database." }, { status: 503 });
  }
}
