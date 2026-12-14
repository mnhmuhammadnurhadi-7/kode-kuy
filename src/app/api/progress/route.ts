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
    const [stored, completions] = await Promise.all([
      prisma.userProgress.findUnique({ where: { userId: user.id } }),
      prisma.lessonCompletion.findMany({ where: { userId: user.id }, select: { lessonId: true } }),
    ]);
    if (!stored) return NextResponse.json({ error: "Progres belum tersedia." }, { status: 404 });
    const refreshed = refreshHearts(stored.hearts, stored.heartUpdatedAt, new Date());
    const progress = refreshed.hearts === stored.hearts && refreshed.heartUpdatedAt === stored.heartUpdatedAt
      ? stored
      : await prisma.userProgress.update({ where: { userId: user.id }, data: refreshed });
    return NextResponse.json({ ...serializeProgress(progress, completions.map((item) => item.lessonId)), heartCap: HEART_CAP });
  } catch {
    return NextResponse.json({ error: "Progres belum dapat dimuat." }, { status: 503 });
  }
}
