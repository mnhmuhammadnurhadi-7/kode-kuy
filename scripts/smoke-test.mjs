import assert from "node:assert/strict";
import { createServer } from "node:net";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import nextEnv from "@next/env";
const { loadEnvConfig } = nextEnv;
import { PrismaClient } from "@prisma/client";

loadEnvConfig(process.cwd());
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required for the local smoke test.");

const prisma = new PrismaClient();
const email = `smoke-${randomUUID()}@example.invalid`;
const password = "KodeKuy-Smoke-123!";
let username = `smoke_${randomUUID().slice(0, 8)}`;
const port = await new Promise((resolve, reject) => {
  const probe = createServer();
  probe.once("error", reject);
  probe.listen(0, "127.0.0.1", () => {
    const address = probe.address();
    probe.close(() => resolve(address.port));
  });
});
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], {
  cwd: process.cwd(),
  stdio: ["ignore", "pipe", "pipe"],
});
let serverOutput = "";
server.stdout.on("data", (chunk) => { serverOutput += chunk.toString(); });
server.stderr.on("data", (chunk) => { serverOutput += chunk.toString(); });
const baseUrl = `http://127.0.0.1:${port}`;
let cookie = "";
let userId = "";

async function request(path, options = {}) {
  return fetch(`${baseUrl}${path}`, options);
}

async function json(response) {
  return response.json();
}

try {
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (server.exitCode !== null) throw new Error(`Next server exited early.\n${serverOutput}`);
    try {
      const response = await request("/api/health");
      const body = await json(response);
      if (response.ok && body.database === "connected") {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  assert.equal(ready, true, `Next server did not become ready.\n${serverOutput}`);

  const anonymousProgress = await request("/api/progress");
  assert.equal(anonymousProgress.status, 401, "Progress must require a session.");

  const registration = await request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, username }),
  });
  assert.equal(registration.status, 201, JSON.stringify(await json(registration.clone())));
  const registrationBody = await json(registration);
  userId = registrationBody.user.id;
  assert.equal(registrationBody.user.username, username);
  const duplicateUsername = await request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: `other-${randomUUID()}@example.invalid`, password, username }),
  });
  assert.equal(duplicateUsername.status, 409, "Usernames must be unique.");
  cookie = registration.headers.get("set-cookie")?.split(";", 1)[0] ?? "";
  assert.ok(cookie.startsWith("kodekuy_session="), "Registration must set an HttpOnly session cookie.");

  const options = { headers: { cookie } };
  const sessionResponse = await request("/api/auth/session", options);
  assert.equal(sessionResponse.status, 200);
  const session = await json(sessionResponse);
  assert.equal(session.user.username, username);
  assert.equal(session.progress.xp, 0);
  assert.equal(session.progress.hearts, 5);
  assert.deepEqual(session.progress.completedLessons, []);
  const storedUser = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  assert.ok(storedUser?.passwordHash.startsWith("$2"), "Passwords must be stored as bcrypt hashes.");

  const anonymousReward = await request("/api/hearts/recover", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ source: "VIDEO" }),
  });
  assert.equal(anonymousReward.status, 401, "Heart rewards must require a session.");
  const invalidReward = await request("/api/hearts/recover", {
    method: "POST",
    headers: { ...options.headers, "Content-Type": "application/json" },
    body: JSON.stringify({ source: "PAYMENT" }),
  });
  assert.equal(invalidReward.status, 400, "Unknown reward sources must be rejected.");
  const fullReward = await request("/api/hearts/recover", {
    method: "POST",
    headers: { ...options.headers, "Content-Type": "application/json" },
    body: JSON.stringify({ source: "VIDEO" }),
  });
  assert.equal(fullReward.status, 409, "A full heart bar must not receive a reward.");
  assert.equal(await prisma.rewardClaim.count({ where: { userId, source: "VIDEO" } }), 0, "A full heart bar must not consume a daily claim.");

  await prisma.userProgress.update({ where: { userId }, data: { hearts: 0, heartUpdatedAt: new Date(Date.now() - 60 * 60 * 1000 - 1_000) } });
  const hourlyRecovery = await request("/api/progress", options);
  assert.equal((await json(hourlyRecovery)).hearts, 1, "One heart must recover after one server-clock hour.");
  await prisma.userProgress.update({ where: { userId }, data: { hearts: 4, heartUpdatedAt: new Date(Date.now() - 3 * 60 * 60 * 1000) } });
  const cappedRecovery = await request("/api/progress", options);
  assert.equal((await json(cappedRecovery)).hearts, 5, "Elapsed recovery must never exceed five hearts.");
  const afterCappedRecovery = await prisma.userProgress.findUnique({ where: { userId } });
  assert.equal(afterCappedRecovery?.heartUpdatedAt, null, "A full heart bar must clear its recovery timer.");

  await prisma.userProgress.update({ where: { userId }, data: { hearts: 2, heartUpdatedAt: new Date() } });
  const premium = await request("/api/hearts/recover", {
    method: "POST",
    headers: { ...options.headers, "Content-Type": "application/json" },
    body: JSON.stringify({ source: "PREMIUM" }),
  });
  assert.equal(premium.status, 200);
  const premiumBody = await json(premium);
  assert.equal(premiumBody.progress.hearts, 5, "Premium demo must fill the heart bar.");
  assert.equal(premiumBody.status, "PENDING", "Premium demo must remain pending admin validation.");
  assert.equal(await prisma.rewardClaim.count({ where: { userId, source: "PREMIUM", premiumStatus: "PENDING" } }), 1);
  await prisma.userProgress.update({ where: { userId }, data: { hearts: 2, heartUpdatedAt: new Date() } });
  const repeatedPremium = await request("/api/hearts/recover", {
    method: "POST",
    headers: { ...options.headers, "Content-Type": "application/json" },
    body: JSON.stringify({ source: "PREMIUM" }),
  });
  assert.equal(repeatedPremium.status, 409, "Premium can only be claimed once per Jakarta day.");
  assert.equal((await prisma.userProgress.findUnique({ where: { userId } }))?.hearts, 2, "A repeated premium claim must not restore hearts.");

  await prisma.userProgress.update({ where: { userId }, data: { hearts: 1, heartUpdatedAt: new Date() } });
  const instagramClaims = await Promise.all([
    request("/api/hearts/recover", { method: "POST", headers: { ...options.headers, "Content-Type": "application/json" }, body: JSON.stringify({ source: "INSTAGRAM" }) }),
    request("/api/hearts/recover", { method: "POST", headers: { ...options.headers, "Content-Type": "application/json" }, body: JSON.stringify({ source: "INSTAGRAM" }) }),
  ]);
  assert.deepEqual(instagramClaims.map((response) => response.status).sort(), [200, 409], "Concurrent duplicate claims must award at most once.");
  assert.equal((await prisma.userProgress.findUnique({ where: { userId } }))?.hearts, 2, "Concurrent duplicate claims must add exactly one heart.");
  assert.equal(await prisma.rewardClaim.count({ where: { userId, source: "INSTAGRAM" } }), 1, "Unique claim records must prevent duplicates.");

  await prisma.userProgress.update({ where: { userId }, data: { hearts: 2, heartUpdatedAt: new Date() } });
  const videoClaim = await request("/api/hearts/recover", {
    method: "POST",
    headers: { ...options.headers, "Content-Type": "application/json" },
    body: JSON.stringify({ source: "VIDEO" }),
  });
  assert.equal((await json(videoClaim)).progress.hearts, 3, "Video must add exactly one heart.");
  const repeatedVideo = await request("/api/hearts/recover", {
    method: "POST",
    headers: { ...options.headers, "Content-Type": "application/json" },
    body: JSON.stringify({ source: "VIDEO" }),
  });
  assert.equal(repeatedVideo.status, 409, "Video can only be claimed once per Jakarta day.");
  await prisma.userProgress.update({ where: { userId }, data: { hearts: 5, heartUpdatedAt: null } });

  const renamedUsername = `${username}_edit`;
  const profileUpdate = await request("/api/profile", {
    method: "PATCH",
    headers: { ...options.headers, "Content-Type": "application/json" },
    body: JSON.stringify({ username: renamedUsername }),
  });
  assert.equal(profileUpdate.status, 200, "A signed-in user can update their username.");
  assert.equal((await json(profileUpdate)).user.username, renamedUsername);
  username = renamedUsername;
  const savedUser = await prisma.user.findUnique({ where: { id: userId }, select: { username: true } });
  assert.equal(savedUser?.username, username, "The profile change must be saved in MySQL.");

  const leaderboardBeforeLessons = await json(await request("/api/leaderboard"));
  assert.equal(leaderboardBeforeLessons.entries.some((entry) => entry.userId === userId), false, "A new user with no XP must not appear in the leaderboard.");

  const locked = await request("/api/lessons/2/check", {
    method: "POST",
    headers: { ...options.headers, "Content-Type": "application/json" },
    body: JSON.stringify({ answer: ["<h1>", "Halo Dunia", "</h1>"] }),
  });
  assert.equal(locked.status, 403, "A lesson must stay locked until its prerequisite is complete.");

  const incorrect = await request("/api/lessons/1/check", {
    method: "POST",
    headers: { ...options.headers, "Content-Type": "application/json" },
    body: JSON.stringify({ answer: "<p>" }),
  });
  assert.equal(incorrect.status, 200);
  const incorrectBody = await json(incorrect);
  assert.equal(incorrectBody.correct, false);
  assert.equal(incorrectBody.progress.hearts, 4);
  assert.equal(incorrectBody.progress.xp, 0);

  const correct = await request("/api/lessons/1/check", {
    method: "POST",
    headers: { ...options.headers, "Content-Type": "application/json" },
    body: JSON.stringify({ answer: "<h1>" }),
  });
  assert.equal(correct.status, 200);
  const correctBody = await json(correct);
  assert.equal(correctBody.correct, true);
  assert.equal(correctBody.earnedXP, 10);
  assert.equal(correctBody.progress.xp, 10);
  assert.equal(correctBody.progress.hearts, 4);

  const repeated = await request("/api/lessons/1/check", {
    method: "POST",
    headers: { ...options.headers, "Content-Type": "application/json" },
    body: JSON.stringify({ answer: "<h1>" }),
  });
  assert.equal((await json(repeated)).earnedXP, 0, "A completed lesson must not award XP twice.");

  const secondLesson = await request("/api/lessons/2/check", {
    method: "POST",
    headers: { ...options.headers, "Content-Type": "application/json" },
    body: JSON.stringify({ answer: ["<h1>", "Halo Dunia", "</h1>"] }),
  });
  assert.equal((await json(secondLesson)).progress.xp, 20);

  const remainingAnswers = [
    "<p>",
    "href",
    "src",
    "alt",
    ["<ol>", "<li>", "HTML", "</li>", "</ol>"],
    "<main>",
    "<label>",
    ["<main>", "<h1>Profilku</h1>", "<p>Aku sedang belajar HTML.</p>", "</main>"],
  ];
  for (const [index, answer] of remainingAnswers.entries()) {
    const lessonId = index + 3;
    const response = await request(`/api/lessons/${lessonId}/check`, {
      method: "POST",
      headers: { ...options.headers, "Content-Type": "application/json" },
      body: JSON.stringify({ answer }),
    });
    assert.equal(response.status, 200, `Level ${lessonId} should accept the account's next lesson.`);
    const result = await json(response);
    assert.equal(result.correct, true, `Level ${lessonId} answer should be correct.`);
    assert.equal(result.progress.xp, lessonId * 10);
  }

  const leaderboardResponse = await request("/api/leaderboard");
  assert.equal(leaderboardResponse.status, 200);
  const leaderboard = await json(leaderboardResponse);
  const userStanding = leaderboard.entries.find((entry) => entry.userId === userId);
  assert.ok(userStanding, "A player with earned XP must appear in the leaderboard.");
  assert.equal(userStanding.username, username);
  assert.equal(userStanding.xp, 100);

  const login = await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(login.status, 200, "Email and password login must work without email verification.");
  const loggedInCookie = login.headers.get("set-cookie")?.split(";", 1)[0] ?? "";
  assert.ok(loggedInCookie.startsWith("kodekuy_session="));
  const persistedSession = await json(await request("/api/auth/session", { headers: { cookie: loggedInCookie } }));
  assert.equal(persistedSession.user.username, username);
  assert.equal(persistedSession.progress.xp, 100, "Progress must persist across a fresh login session.");
  assert.deepEqual(persistedSession.progress.completedLessons, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

  const logout = await request("/api/auth/logout", { method: "POST", headers: { cookie: loggedInCookie } });
  assert.equal(logout.status, 200);
  const loggedOut = await request("/api/auth/session", { headers: { cookie: loggedInCookie } });
  assert.equal(loggedOut.status, 401, "Logout must revoke the stored session.");

  console.log("Local smoke test passed: chosen username, profile update, auth, ten lessons, progress, and leaderboard.");
} catch (error) {
  console.error(error);
  console.error(serverOutput);
  process.exitCode = 1;
} finally {
  try {
    if (email) await prisma.user.deleteMany({ where: { email } });
  } finally {
    server.kill();
    await prisma.$disconnect();
  }
}
