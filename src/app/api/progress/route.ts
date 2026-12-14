import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { HEART_CAP, refreshHearts, serializeProgress } from "@/lib/account";
import { getDatabase } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await getSessionUser(request).catch(() => null);
  if (!user) return NextResponse.json({ error: "Sesi tidak tersedia." }, { status: 401 });

  try {
    const prisma = getDatabase();
    const result = await prisma.$transaction(async (tx) => {
      const [stored, completions] = await Promise.all([
        tx.userProgress.findUnique({ where: { userId: user.id } }),
        tx.lessonCompletion.findMany({ where: { userId: user.id }, select: { lessonId: true } }),
      ]);
      if (!stored) return null;
      const refreshed = refreshHearts(stored.hearts, stored.heartUpdatedAt, new Date());
      const unchanged = refreshed.hearts === stored.hearts && refreshed.heartUpdatedAt?.getTime() === stored.heartUpdatedAt?.getTime();
      const progress = unchanged
        ? stored
        : await tx.userProgress.update({ where: { userId: user.id }, data: refreshed });
      return { progress, completedLessons: completions.map((item) => item.lessonId) };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (!result) return NextResponse.json({ error: "Progres belum tersedia." }, { status: 404 });
    return NextResponse.json({ ...serializeProgress(result.progress, result.completedLessons), heartCap: HEART_CAP });
  } catch {
    return NextResponse.json({ error: "Progres belum dapat dimuat." }, { status: 503 });
  }
}
