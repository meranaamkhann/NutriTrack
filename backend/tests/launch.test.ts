import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";
import request from "supertest";
import path from "node:path";
import { eq } from "drizzle-orm";
import { buildApp } from "../src/app.js";
import { db } from "../src/db/client.js";
import { foods, users, foodLogs, recipeLogs } from "../src/db/schema.js";
import { importUsda, parseCsvLine } from "../src/db/import-usda.js";
import { registerAndLogin, bearer, createFood } from "./helpers/api.js";
import { truncateAll, closeDb } from "./helpers/db.js";

const app = buildApp();
beforeEach(async () => {
  await truncateAll();
});
afterAll(async () => {
  await closeDb();
});

describe("water tracking", () => {
  it("stores one running total per day and can clear it", async () => {
    const { token } = await registerAndLogin(app);
    const empty = await request(app).get("/water?date=2026-11-30").set(bearer(token));
    expect(empty.body).toEqual({ date: "2026-11-30", ml: 0 });

    await request(app).put("/water").set(bearer(token)).send({ date: "2026-11-30", ml: 500 });
    const second = await request(app).put("/water").set(bearer(token)).send({ date: "2026-11-30", ml: 750 });
    expect(second.body.ml).toBe(750);
    expect((await request(app).get("/water?date=2026-11-30").set(bearer(token))).body.ml).toBe(750);

    await request(app).put("/water").set(bearer(token)).send({ date: "2026-11-30", ml: 0 });
    expect((await request(app).get("/water?date=2026-11-30").set(bearer(token))).body.ml).toBe(0);
  });

  it("rejects absurd amounts and keeps each person's water private", async () => {
    const a = await registerAndLogin(app);
    const b = await registerAndLogin(app);
    expect((await request(app).put("/water").set(bearer(a.token)).send({ date: "2026-11-30", ml: 99999 })).status).toBe(400);
    expect((await request(app).put("/water").set(bearer(a.token)).send({ date: "2026-11-30", ml: -5 })).status).toBe(400);
    await request(app).put("/water").set(bearer(a.token)).send({ date: "2026-11-30", ml: 900 });
    expect((await request(app).get("/water?date=2026-11-30").set(bearer(b.token))).body.ml).toBe(0);
    expect((await request(app).get("/water?date=2026-11-30")).status).toBe(401);
  });
});

describe("copy a day", () => {
  async function logOn(token: string, foodId: string, date: string, meal: string, quantity = 100) {
    const res = await request(app).post("/logs").set(bearer(token)).send({ foodId, quantity, meal, loggedAt: `${date}T10:00:00.000Z`, loggedDate: date });
    expect(res.status).toBe(201);
  }

  it("copies yesterday onto today from the saved snapshots, and only once", async () => {
    const { token } = await registerAndLogin(app);
    const food = await createFood(app, token, { name: "Oats", calories: 380 });
    await logOn(token, food.id, "2026-11-29", "BREAKFAST", 50);
    await logOn(token, food.id, "2026-11-29", "LUNCH", 100);

    // The food is edited afterwards; the copy must match what was logged, not the new value.
    await request(app).put(`/foods/${food.id}`).set(bearer(token)).send({ calories: 999 });

    const first = await request(app).post("/logs/copy").set(bearer(token)).send({ fromDate: "2026-11-29", toDate: "2026-11-30" });
    expect(first.status).toBe(200);
    expect(first.body).toEqual({ copied: 2, available: 2 });

    const again = await request(app).post("/logs/copy").set(bearer(token)).send({ fromDate: "2026-11-29", toDate: "2026-11-30" });
    expect(again.body).toEqual({ copied: 0, available: 2 });

    const diary = await request(app).get("/diary?date=2026-11-30").set(bearer(token));
    expect(diary.body.entries).toHaveLength(2);
    const calories = diary.body.entries.map((e: { calories: number }) => e.calories).sort((a: number, b: number) => a - b);
    expect(calories).toEqual([190, 380]);
  });

  it("can copy a single meal, and refuses a pointless same-day copy", async () => {
    const { token } = await registerAndLogin(app);
    const food = await createFood(app, token);
    await logOn(token, food.id, "2026-11-29", "BREAKFAST");
    await logOn(token, food.id, "2026-11-29", "DINNER");
    const res = await request(app).post("/logs/copy").set(bearer(token)).send({ fromDate: "2026-11-29", toDate: "2026-11-30", meal: "DINNER" });
    expect(res.body).toEqual({ copied: 1, available: 1 });
    const same = await request(app).post("/logs/copy").set(bearer(token)).send({ fromDate: "2026-11-29", toDate: "2026-11-29" });
    expect(same.status).toBe(400);
  });

  it("copies only your own entries, and recipe entries too", async () => {
    const a = await registerAndLogin(app);
    const b = await registerAndLogin(app);
    const food = await createFood(app, a.token);
    await logOn(a.token, food.id, "2026-11-29", "LUNCH");
    const [userA] = await db.select().from(users).where(eq(users.email, a.email));
    await db.insert(recipeLogs).values({
      userId: userA.id, recipeNameSnapshot: "Stew", caloriesSnapshot: 400, proteinGSnapshot: 20, carbGSnapshot: 30, fatGSnapshot: 10,
      servingsConsumed: 1, meal: "DINNER", loggedDate: new Date("2026-11-29"), loggedAt: new Date("2026-11-29T18:00:00Z")
    });

    const nothing = await request(app).post("/logs/copy").set(bearer(b.token)).send({ fromDate: "2026-11-29", toDate: "2026-11-30" });
    expect(nothing.body).toEqual({ copied: 0, available: 0 });

    const mine = await request(app).post("/logs/copy").set(bearer(a.token)).send({ fromDate: "2026-11-29", toDate: "2026-11-30" });
    expect(mine.body).toEqual({ copied: 2, available: 2 });
    expect(await db.select().from(recipeLogs).where(eq(recipeLogs.userId, userA.id))).toHaveLength(2);
    expect(await db.select().from(foodLogs).where(eq(foodLogs.userId, userA.id))).toHaveLength(2);
  });
});

describe("barcode lookup", () => {
  const offBody = (nutriments: Record<string, unknown>, name = "Choco Spread") => ({
    status: 1,
    product: { product_name: name, brands: "Acme, Other", nutriments }
  });
  const mockFetch = (impl: () => Promise<Response>) => vi.spyOn(globalThis, "fetch").mockImplementation(impl as never);

  it("creates a shared, unverified food from Open Food Facts and remembers it", async () => {
    const { token } = await registerAndLogin(app);
    const spy = mockFetch(async () =>
      new Response(JSON.stringify(offBody({ "energy-kcal_100g": 539, proteins_100g: 6.3, carbohydrates_100g: 57.5, fat_100g: 30.9, fiber_100g: 3.4 })), { status: 200 })
    );
    const first = await request(app).get("/foods/barcode/3017620422003").set(bearer(token));
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ name: "Choco Spread", brand: "Acme", source: "IMPORTED", verificationStatus: "UNVERIFIED", ownerId: null });
    expect(Number(first.body.calories)).toBe(539);

    const second = await request(app).get("/foods/barcode/3017620422003").set(bearer(token));
    expect(second.body.id).toBe(first.body.id);
    expect(spy).toHaveBeenCalledTimes(1); // the second lookup came from our own database
    spy.mockRestore();
  });

  it("rejects malformed codes without calling out, and handles missing or bad products", async () => {
    const { token } = await registerAndLogin(app);
    const spy = mockFetch(async () => new Response("{}", { status: 404 }));
    expect((await request(app).get("/foods/barcode/abc").set(bearer(token))).status).toBe(400);
    expect((await request(app).get("/foods/barcode/123").set(bearer(token))).status).toBe(400);
    expect(spy).not.toHaveBeenCalled();

    expect((await request(app).get("/foods/barcode/3017620422003").set(bearer(token))).status).toBe(404);

    spy.mockImplementation((async () => new Response(JSON.stringify(offBody({ proteins_100g: 5 })), { status: 200 })) as never);
    const noKcal = await request(app).get("/foods/barcode/4000000000001").set(bearer(token));
    expect(noKcal.status).toBe(400);
    expect(noKcal.body.message).toMatch(/calorie/i);

    spy.mockImplementation((async () => new Response(JSON.stringify(offBody({ "energy-kcal_100g": "lots", proteins_100g: 5 })), { status: 200 })) as never);
    expect((await request(app).get("/foods/barcode/4000000000002").set(bearer(token))).status).toBe(404);

    spy.mockImplementation((async () => new Response(JSON.stringify(offBody({ "energy-kcal_100g": 4000 })), { status: 200 })) as never);
    expect((await request(app).get("/foods/barcode/4000000000003").set(bearer(token))).status).toBe(400);
    spy.mockRestore();
  });

  it("reports the service as unavailable (503) when Open Food Facts is down", async () => {
    const { token } = await registerAndLogin(app);
    const spy = mockFetch(async () => {
      throw new Error("network down");
    });
    const res = await request(app).get("/foods/barcode/3017620422003").set(bearer(token));
    expect(res.status).toBe(503);
    spy.mockRestore();
  });

  it("requires a signed-in user", async () => {
    expect((await request(app).get("/foods/barcode/3017620422003")).status).toBe(401);
  });
});

describe("USDA import", () => {
  const dir = path.join(__dirname, "fixtures", "usda");

  it("parses quoted CSV fields", () => {
    expect(parseCsvLine('1,"a, b","say ""hi""",x')).toEqual(["1", "a, b", 'say "hi"', "x"]);
  });

  it("imports the right foods per 100 g, skips bad records, and is safe to repeat", async () => {
    const first = await importUsda(dir);
    // 4 importable types in the fixture (apple, bread, no-calorie item, impossible, almonds); branded is ignored
    expect(first).toEqual({ read: 5, added: 3, skipped: 2 });

    const apple = (await db.select().from(foods).where(eq(foods.externalId, "usda:1001")))[0];
    expect(apple).toMatchObject({ name: "Apples, raw, with skin", source: "IMPORTED", verificationStatus: "VERIFIED", ownerId: null, servingUnit: "G" });
    expect(Number(apple.calories)).toBe(52);
    expect(Number(apple.fiberG)).toBe(2.4);

    const bread = (await db.select().from(foods).where(eq(foods.externalId, "usda:1002")))[0];
    expect(bread.name).toBe('Bread, whole-wheat, "commercially prepared"');
    const almonds = (await db.select().from(foods).where(eq(foods.externalId, "usda:1006")))[0];
    expect(Number(almonds.calories)).toBe(579); // energy found under the alternate nutrient id

    const again = await importUsda(dir);
    expect(again.added).toBe(0);
    expect((await db.select().from(foods)).length).toBe(3);
  });

  it("explains what to do when pointed at the wrong folder", async () => {
    await expect(importUsda(path.join(__dirname, "fixtures"))).rejects.toThrow(/unzipped FoodData Central folder/);
  });
});

describe("food search ranking", () => {
  it("puts the exact and shortest matches first", async () => {
    const { token } = await registerAndLogin(app);
    await createFood(app, token, { name: "Pineapple" });
    await createFood(app, token, { name: "Apple pie filling, canned" });
    await createFood(app, token, { name: "Apple" });
    await createFood(app, token, { name: "Apple juice" });
    const res = await request(app).get("/foods?q=apple").set(bearer(token));
    expect(res.body.map((f: { name: string }) => f.name)).toEqual(["Apple", "Apple juice", "Apple pie filling, canned", "Pineapple"]);
  });
});

describe("admin food list", () => {
  it("shows only shared foods, can filter by status, and is admin-only", async () => {
    const admin = await registerAndLogin(app);
    const user = await registerAndLogin(app);
    await db.update(users).set({ role: "ADMIN" }).where(eq(users.email, admin.email));
    await createFood(app, user.token, { name: "Private snack" });
    await db.insert(foods).values([
      { name: "Shared A", servingSize: 100, servingUnit: "G", calories: 100, proteinG: 1, carbG: 1, fatG: 1, source: "IMPORTED", verificationStatus: "UNVERIFIED" },
      { name: "Shared B", servingSize: 100, servingUnit: "G", calories: 100, proteinG: 1, carbG: 1, fatG: 1, source: "IMPORTED", verificationStatus: "VERIFIED" }
    ]);

    expect((await request(app).get("/admin/foods").set(bearer(user.token))).status).toBe(403);

    const all = await request(app).get("/admin/foods").set(bearer(admin.token));
    expect(all.body.items.map((f: { name: string }) => f.name).sort()).toEqual(["Shared A", "Shared B"]);
    const unverified = await request(app).get("/admin/foods?status=UNVERIFIED").set(bearer(admin.token));
    expect(unverified.body.items.map((f: { name: string }) => f.name)).toEqual(["Shared A"]);
    expect(unverified.body.hasMore).toBe(false);
  });
});
