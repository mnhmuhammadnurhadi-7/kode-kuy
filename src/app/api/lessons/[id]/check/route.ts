import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { dateFromDay, HEART_CAP, jakartaDay, refreshHearts, serializeProgress } from "@/lib/account";
import { getDatabase } from "@/lib/db";
import { lessonFor } from "@/lib/lessons";
import { getSessionUser } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser(request).catch(() => null);
  if (!user) return NextResponse.json({ error: "Silakan masuk untuk menyimpan progres belajar." }, { status: 401 });

  const { id: rawId } = await params;
  const id = Number(rawId);
  const lesson = Number.isInteger(id) ? lessonFor(id) : undefined;
  if (!lesson) return NextResponse.json({ error: "Level tidak ditemukan." }, { status: 404 });

  let body: { answer?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Jawaban tidak terbaca." }, { status: 400 });
  }
  const answer = Array.isArray(body.answer) && body.answer.every((part) => typeof part === "string")
    ? body.answer.join("|")
    : typeof body.answer === "string"
      ? body.answer
      : null;
  if (answer === null || answer.length > 2_000) {
    return NextResponse.json({ error: "Format jawaban tidak valid." }, { status: 400 });
  }

  try {
    const prisma = getDatabase();
    const result = await prisma.$transaction(async (tx) => {
      const progress = await tx.userProgress.findUnique({ where: { userId: user.id } });
      if (!progress) return { error: "Progres akun belum tersedia.", status: 503 as const };

      const previous = lesson.id > 1
        ? await tx.lessonCompletion.findUnique({ where: { userId_lessonId: { userId: user.id, lessonId: lesson.id - 1 } } })
        : true;
      if (!previous) return { error: "Selesaikan level sebelumnya lebih dulu.", status: 403 as const };

      const now = new Date();
      const refreshed = refreshHearts(progress.hearts, progress.heartUpdatedAt, now);
      if (refreshed.hearts <= 0) {
        if (refreshed.hearts !== progress.hearts || refreshed.heartUpdatedAt !== progress.heartUpdatedAt) {
          await tx.userProgress.update({ where: { userId: user.id }, data: refreshed });
        }
        return { error: "Nyawa kamu habis. Tunggu pemulihan nyawa sebelum mencoba lagi.", status: 403 as const };
      }

      const correct = answer === lesson.answer;
      await tx.lessonAttempt.create({ data: { userId: user.id, lessonId: lesson.id, answer, correct } });

      let hearts = refreshed.hearts;
      let heartUpdatedAt = refreshed.heartUpdatedAt;
      if (!correct) {
        heartUpdatedAt = hearts === HEART_CAP ? now : heartUpdatedAt ?? now;
        hearts -= 1;
      }

      let earnedXP = 0;
      let xp = progress.xp;
      let streak = progress.streak;
      let lastStudyDay = progress.lastStudyDay;
      if (correct) {
        const today = jakartaDay(now);
        const yesterday = jakartaDay(new Date(now.getTime() - 24 * 60 * 60 * 1000));
        const previousDay = lastStudyDay?.toISOString().slice(0, 10) ?? null;
        if (previousDay !== today) {
          streak = previousDay === yesterday ? streak + 1 : 1;
          lastStudyDay = dateFromDay(today);
        }

        const completion = await tx.lessonCompletion.createMany({
          data: [{ userId: user.id, lessonId: lesson.id, xpAwarded: 10 }],
          skipDuplicates: true,
        });
        if (completion.count > 0) {
          earnedXP = 10;
          xp += earnedXP;
          await tx.dailyActivity.upsert({
            where: { userId_activityDay: { userId: user.id, activityDay: dateFromDay(today) } },
            create: { userId: user.id, activityDay: dateFromDay(today), xpEarned: earnedXP, lessonsCompleted: 1 },
            update: { xpEarned: { increment: earnedXP }, lessonsCompleted: { increment: 1 } },
          });
        }
      }

      const updated = await tx.userProgress.update({
        where: { userId: user.id },
        data: { hearts, heartUpdatedAt, xp, streak, lastStudyDay },
      });
      const completions = await tx.lessonCompletion.findMany({ where: { userId: user.id }, select: { lessonId: true } });
      return {
        correct,
        explanation: lesson.explanation,
        previewCode: lesson.previewCode,
        earnedXP,
        progress: { ...serializeProgress(updated, completions.map((item) => item.lessonId)), heartCap: HEART_CAP },
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Jawaban belum dapat disimpan. Periksa koneksi lalu coba lagi." }, { status: 503 });
  }
}
