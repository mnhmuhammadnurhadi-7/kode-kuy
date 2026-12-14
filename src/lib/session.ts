import { createHash, randomBytes } from "node:crypto";
import type { User } from "@prisma/client";
import { getDatabase } from "@/lib/db";

export const SESSION_COOKIE = "kodekuy_session";
export const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 30;

export function createSessionToken() {
  return randomBytes(32).toString("base64url");
}

export function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function sessionTokenFromRequest(request: Request) {
  const cookie = request.headers.get("cookie")?.split(";").map((item) => item.trim())
    .find((item) => item.startsWith(`${SESSION_COOKIE}=`));
  const token = cookie?.slice(SESSION_COOKIE.length + 1);
  return token && /^[A-Za-z0-9_-]{40,50}$/.test(token) ? token : null;
}

export async function getSessionUser(request: Request): Promise<User | null> {
  const token = sessionTokenFromRequest(request);
  if (!token) return null;

  const prisma = getDatabase();
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    include: { user: true },
  });
  if (!session) return null;
  if (session.expiresAt <= new Date()) {
    await prisma.session.delete({ where: { id: session.id } });
    return null;
  }
  return session.user;
}

export function getSessionToken(request: Request) {
  return sessionTokenFromRequest(request);
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  };
}
