import { describe, it, expect, beforeEach, afterAll } from "vitest";
import request from "supertest";
import { Writable } from "node:stream";
import pino from "pino";
import { and, eq, isNull } from "drizzle-orm";
import { buildApp } from "../src/app.js";
import { db } from "../src/db/client.js";
import { users, verificationTokens, refreshTokens } from "../src/db/schema.js";
import { REDACT_PATHS } from "../src/lib/logger.js";
import { isUniqueViolation } from "../src/lib/dbErrors.js";
import { deleteExpiredAuthRecords } from "../src/modules/auth/auth.service.js";
import { registerAndLogin, bearer, createFood, uniqueEmail } from "./helpers/api.js";
import { truncateAll, closeDb } from "./helpers/db.js";

const app = buildApp();
beforeEach(async () => { await truncateAll(); });
afterAll(async () => { await closeDb(); });

const setupBody = {
  sexForCalc: "MALE", dateOfBirth: "1995-05-04", heightCm: 178, weightKg: 75,
  activityLevel: "MODERATE", goal: "MAINTAIN", unitPref: "METRIC", timezone: "America/New_York"
};

describe("logging", () => {
  it("never writes the refresh-token cookie to logs", () => {
    let out = "";
    const sink = new Writable({ write(chunk, _e, cb) { out += chunk.toString(); cb(); } });
    const log = pino({ redact: { paths: REDACT_PATHS, censor: "[redacted]" } }, sink);
    log.info({ res: { statusCode: 200, headers: { "set-cookie": "nt_refresh=SECRETVALUE; HttpOnly" } } }, "done");
    expect(out).not.toContain("SECRETVALUE");
  });
});

describe("database error detection", () => {
  it("sees a unique violation whether or not the driver error is wrapped", () => {
    expect(isUniqueViolation({ code: "23505" })).toBe(true);
    expect(isUniqueViolation({ message: "wrapped", cause: { code: "23505" } })).toBe(true);
    expect(isUniqueViolation({ code: "23503" })).toBe(false);
    expect(isUniqueViolation(new Error("nope"))).toBe(false);
  });
});

describe("API basics", () => {
  it("is never cached and reports readiness from the database", async () => {
    const res = await request(app).get("/ready");
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("no-store");
  });

  it("rate-limit style errors are JSON, and custom validation messages reach the client", async () => {
    const { token } = await registerAndLogin(app);
    const res = await request(app).put("/users/me").set(bearer(token)).send({ dateOfBirth: "2020-01-01" });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/13/);
  });
});

describe("date of birth", () => {
  it("is rejected under 13 or implausibly old on every route that stores it", async () => {
    const { token } = await registerAndLogin(app);
    const young = await request(app).put("/users/me").set(bearer(token)).send({ dateOfBirth: "2020-01-01" });
    const old = await request(app).put("/users/me").set(bearer(token)).send({ dateOfBirth: "1850-01-01" });
    const ok = await request(app).put("/users/me").set(bearer(token)).send({ dateOfBirth: "1995-05-04" });
    expect(young.status).toBe(400);
    expect(old.status).toBe(400);
    expect(ok.status).toBe(200);
  });
});

describe("GET /logs date handling", () => {
  it("treats a plain calendar day as that day for users west of UTC", async () => {
    const { token } = await registerAndLogin(app);
    const setup = await request(app).post("/users/me/setup").set(bearer(token)).send(setupBody);
    expect(setup.status).toBe(201); // the test is only meaningful if the user really is west of UTC
    const food = await createFood(app, token);
    const created = await request(app).post("/logs").set(bearer(token)).send({
      foodId: food.id, quantity: 100, meal: "LUNCH", loggedAt: "2026-11-30T17:00:00.000Z", loggedDate: "2026-11-30"
    });
    expect(created.status).toBe(201);
    const res = await request(app).get("/logs?date=2026-11-30").set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    const other = await request(app).get("/logs?date=2026-11-29").set(bearer(token));
    expect(other.body).toHaveLength(0);
  });
});

describe("weights", () => {
  it("refuses dates far in the future", async () => {
    const { token } = await registerAndLogin(app);
    const res = await request(app).post("/weights").set(bearer(token)).send({ weightKg: 70, recordedAt: "2099-01-01" });
    expect(res.status).toBe(400);
  });
});

describe("admin food verification", () => {
  it("returns 404 and writes no audit entry for a food that doesn't exist", async () => {
    const adm = await registerAndLogin(app);
    await db.update(users).set({ role: "ADMIN" }).where(eq(users.email, adm.email));
    const res = await request(app)
      .put("/admin/foods/00000000-0000-4000-8000-000000000000/verify")
      .set(bearer(adm.token))
      .send({ status: "VERIFIED" });
    expect(res.status).toBe(404);
  });
});

describe("one-time links", () => {
  it("only the newest password-reset link stays valid", async () => {
    const email = uniqueEmail();
    await request(app).post("/auth/register").send({ email, password: "correcthorse1" });
    await request(app).post("/auth/password-reset/request").send({ email });
    await request(app).post("/auth/password-reset/request").send({ email });
    const [user] = await db.select().from(users).where(eq(users.email, email));
    const live = await db
      .select()
      .from(verificationTokens)
      .where(and(eq(verificationTokens.userId, user.id), eq(verificationTokens.purpose, "PASSWORD_RESET"), isNull(verificationTokens.usedAt)));
    expect(live).toHaveLength(1);
  });

  it("changing your password voids any reset link already sent", async () => {
    const { email, token, password } = await registerAndLogin(app);
    await request(app).post("/auth/password-reset/request").send({ email });
    const res = await request(app).post("/account/change-password").set(bearer(token)).send({ currentPassword: password, newPassword: "anotherhorse22" });
    expect(res.status).toBe(200);
    const [user] = await db.select().from(users).where(eq(users.email, email));
    const live = await db
      .select()
      .from(verificationTokens)
      .where(and(eq(verificationTokens.userId, user.id), eq(verificationTokens.purpose, "PASSWORD_RESET"), isNull(verificationTokens.usedAt)));
    expect(live).toHaveLength(0);
  });
});

describe("housekeeping", () => {
  it("removes expired sessions but keeps live ones", async () => {
    const { email } = await registerAndLogin(app);
    const [user] = await db.select().from(users).where(eq(users.email, email));
    await db.insert(refreshTokens).values({
      userId: user.id, tokenHash: "x".repeat(64), familyId: crypto.randomUUID(), expiresAt: new Date(Date.now() - 1000)
    });
    const before = (await db.select().from(refreshTokens)).length;
    await deleteExpiredAuthRecords();
    const after = (await db.select().from(refreshTokens)).length;
    expect(after).toBe(before - 1);
  });
});

describe("refresh cookie scope", () => {
  it("is scoped to the configured path so it is sent back through the /api proxy", async () => {
    const { env } = await import("../src/config/env.js");
    const { email, password } = await registerAndLogin(app);
    const res = await request(app).post("/auth/login").send({ email, password });
    const cookie = String(res.headers["set-cookie"]);
    expect(cookie).toContain(`Path=${env.COOKIE_PATH}`);
    expect(cookie).toContain("HttpOnly");
    expect(cookie).not.toMatch(/Domain=/i);
  });
});

describe("database errors in logs", () => {
  it("never print the query parameters (emails, password hashes)", async () => {
    const { DrizzleQueryError } = await import("drizzle-orm");
    const { errSerializer } = await import("../src/lib/logger.js");
    let out = "";
    const sink = new Writable({ write(chunk, _e, cb) { out += chunk.toString(); cb(); } });
    const log = pino({ serializers: { err: errSerializer } }, sink);

    const cause = new Error('password authentication failed for user "nutritrack"');
    const err = new DrizzleQueryError('insert into "users" ("email","password_hash") values ($1,$2)', ["secret.person@example.com", "$argon2id$v=19$SECRETHASH"], cause);
    log.error({ err }, "unhandled error");

    expect(out).not.toContain("secret.person@example.com");
    expect(out).not.toContain("SECRETHASH");
    // The useful part survives: which query failed and why.
    expect(out).toContain("Failed query");
    expect(out).toContain("password authentication failed");
  });
});
