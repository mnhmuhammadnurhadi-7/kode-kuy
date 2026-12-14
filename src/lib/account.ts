import type { UserProgress } from "@prisma/client";

export const HEART_CAP = 5;
export const HEART_INTERVAL_MS = 60 * 60 * 1000;

export function jakartaDay(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function dateFromDay(day: string) {
  return new Date(`${day}T00:00:00.000Z`);
}

export function serializeProgress(progress: UserProgress, completedLessons: number[]) {
  return {
    xp: progress.xp,
    streak: progress.streak,
    hearts: progress.hearts,
    completedLessons,
    lastStudyDay: progress.lastStudyDay ? progress.lastStudyDay.toISOString().slice(0, 10) : null,
    lastHeartAt: progress.heartUpdatedAt?.getTime() ?? null,
    serverNow: Date.now(),
  };
}

export function refreshHearts(hearts: number, heartUpdatedAt: Date | null, now: Date) {
  if (hearts >= HEART_CAP) return { hearts: HEART_CAP, heartUpdatedAt: null };
  if (!heartUpdatedAt) return { hearts, heartUpdatedAt: now };
  const recovered = Math.floor((now.getTime() - heartUpdatedAt.getTime()) / HEART_INTERVAL_MS);
  if (recovered < 1) return { hearts, heartUpdatedAt };
  const nextHearts = Math.min(HEART_CAP, hearts + recovered);
  return {
    hearts: nextHearts,
    heartUpdatedAt: nextHearts === HEART_CAP ? null : new Date(heartUpdatedAt.getTime() + recovered * HEART_INTERVAL_MS),
  };
}
