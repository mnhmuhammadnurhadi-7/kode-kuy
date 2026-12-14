import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { dateFromDay, HEART_CAP, jakartaDay, refreshHearts, serializeProgress } from "@/lib/account";
import { getDatabase } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export const runtime = "nodejs";

const rewardSources = ["VIDEO", "INSTAGRAM", "PREMIUM"] as const;
type RewardSource = (typeof rewardSources)[number];

function prismaCode(error: unknown, code: string) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

export async function POST(request: Request) {
  const user = await getSessionUser(request).catch(() => null);
  if (!user) return NextResponse.json({ error: "Silakan masuk untuk memulihkan nyawa." }, { status: 401 });

  let body: { source?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Pilihan pemulihan tidak terbaca." }, { status: 400 });
  }
  if (typeof body.source !== "string" || !rewardSources.includes(body.source as RewardSource)) {
    return NextResponse.json({ error: "Sumber pemulihan tidak valid." }, { status: 400 });
  }
  const source = body.source as RewardSource;
  let prisma: ReturnType<typeof getDatabase>;
  try {
    prisma = getDatabase();
  } catch {
    return NextResponse.json({ error: "Database belum dapat dihubungi." }, { status: 503 });
  }
  const now = new Date();
  const day = jakartaDay(now);
  const claimDay = dateFromDay(day);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const result = await prisma.$transaction(async (tx) => {
        const stored = await tx.userProgress.findUnique({ where: { userId: user.id } });
        if (!stored) return { error: "Progres akun belum tersedia.", httpStatus: 503 as const };

        const refreshed = refreshHearts(stored.hearts, stored.heartUpdatedAt, now);
        const refreshedChanged = refreshed.hearts !== stored.hearts || refreshed.heartUpdatedAt?.getTime() !== stored.heartUpdatedAt?.getTime();
        const current = refreshedChanged
          ? await tx.userProgress.update({ where: { userId: user.id }, data: refreshed })
          : stored;

        if (current.hearts >= HEART_CAP) {
          return { error: "Nyawa sudah penuh. Jatah klaim harian tidak digunakan.", httpStatus: 409 as const };
        }

        const existing = await tx.rewardClaim.findUnique({
          where: { userId_source_claimDay: { userId: user.id, source, claimDay } },
        });
        if (existing) {
          return { error: "Reward dari pilihan ini sudah diklaim hari ini.", httpStatus: 409 as const };
        }

        const premiumStatus = source === "PREMIUM" ? "PENDING" as const : null;
        await tx.rewardClaim.create({
          data: { userId: user.id, source, claimDay, premiumStatus },
        });

        const hearts = source === "PREMIUM" ? HEART_CAP : Math.min(HEART_CAP, current.hearts + 1);
        const heartUpdatedAt = hearts === HEART_CAP ? null : refreshed.heartUpdatedAt;
        const updated = await tx.userProgress.update({
          where: { userId: user.id },
          data: { hearts, heartUpdatedAt },
        });
        const completions = await tx.lessonCompletion.findMany({
          where: { userId: user.id },
          select: { lessonId: true },
        });

        return {
          source,
          status: premiumStatus,
          progress: { ...serializeProgress(updated, completions.map((item) => item.lessonId)), heartCap: HEART_CAP },
        };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

      if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.httpStatus });
      return NextResponse.json(result);
    } catch (error) {
      if (prismaCode(error, "P2002")) {
        return NextResponse.json({ error: "Reward dari pilihan ini sudah diklaim hari ini." }, { status: 409 });
      }
      if (prismaCode(error, "P2034") && attempt < 2) continue;
      if (prismaCode(error, "P2034")) {
        return NextResponse.json({ error: "Klaim sedang diproses. Perbarui progres lalu coba lagi." }, { status: 409 });
      }
      return NextResponse.json({ error: "Nyawa belum dapat dipulihkan. Periksa koneksi lalu coba lagi." }, { status: 503 });
    }
  }

  return NextResponse.json({ error: "Klaim belum dapat diproses. Coba lagi." }, { status: 503 });
}
