import { NextResponse } from "next/server";
import { dateFromDay, jakartaDay } from "@/lib/account";
import { getDatabase } from "@/lib/db";

export const runtime = "nodejs";

function mondayOf(day: string) {
  const date = new Date(`${day}T00:00:00.000Z`);
  const weekday = date.getUTCDay();
  date.setUTCDate(date.getUTCDate() - ((weekday + 6) % 7));
  return date.toISOString().slice(0, 10);
}

export async function GET() {
  try {
    const prisma = getDatabase();
    const today = jakartaDay(new Date());
    const weekStart = dateFromDay(mondayOf(today));
    const weekEnd = dateFromDay(today);
    const totals = await prisma.dailyActivity.groupBy({
      by: ["userId"],
      where: { activityDay: { gte: weekStart, lte: weekEnd } },
      _sum: { xpEarned: true, lessonsCompleted: true },
      orderBy: [{ _sum: { xpEarned: "desc" } }, { userId: "asc" }],
    });
    const users = totals.length
      ? await prisma.user.findMany({ where: { id: { in: totals.map((row) => row.userId) } }, select: { id: true, username: true } })
      : [];
    const names = new Map(users.map((user) => [user.id, user.username]));
    return NextResponse.json({
      weekStart: mondayOf(today),
      weekEnd: today,
      entries: totals.map((row) => ({
        userId: row.userId,
        username: names.get(row.userId) ?? "pelajar",
        xp: row._sum.xpEarned ?? 0,
        lessonsCompleted: row._sum.lessonsCompleted ?? 0,
      })),
    });
  } catch {
    return NextResponse.json({ error: "Papan peringkat belum dapat dimuat." }, { status: 503 });
  }
}
