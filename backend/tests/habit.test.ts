import { describe, it, expect, beforeEach, afterAll } from "vitest";
import request from "supertest";
import { buildApp } from "../src/app.js";
import { db } from "../src/db/client.js";
import { foods } from "../src/db/schema.js";
import { registerAndLogin, bearer, createFood } from "./helpers/api.js";
import { truncateAll, closeDb } from "./helpers/db.js";

const app = buildApp();
beforeEach(async () => {
  await truncateAll();
});
afterAll(async () => {
  await closeDb();
});

const system = (name: string, servingUnit: "G" | "PIECE" = "PIECE", calories = 100) =>
  db.insert(foods).values({ name, servingSize: servingUnit === "G" ? 100 : 1, servingUnit, calories, proteinG: 5, carbG: 10, fatG: 2, source: "SYSTEM", verificationStatus: "VERIFIED" });

async function logFood(token: string, foodId: string, meal: string, quantity: number, at: string) {
  const res = await request(app).post("/logs").set(bearer(token)).send({ foodId, quantity, meal, loggedAt: at, loggedDate: at.slice(0, 10) });
  expect(res.status).toBe(201);
}

describe("your usual foods", () => {
  it("offers common starting points to someone with no history", async () => {
    const { token } = await registerAndLogin(app);
    await system("Banana");
    await system("Idli");
    await system("Rice, white, cooked", "G");
    const res = await request(app).get("/foods/usual?meal=BREAKFAST").set(bearer(token));
    expect(res.status).toBe(200);
    const names = res.body.map((u: { food: { name: string } }) => u.food.name);
    expect(names).toEqual(["Banana", "Idli"]); // only foods that exist; rice is a lunch suggestion
    expect(res.body.every((u: { kind: string }) => u.kind === "starter")).toBe(true);
    expect(res.body.find((u: { food: { name: string } }) => u.food.name === "Idli").quantity).toBe(2);
  });

  it("puts what you log most first, with the amount you used last time", async () => {
    const { token } = await registerAndLogin(app);
    const oats = await createFood(app, token, { name: "My oats" });
    const eggs = await createFood(app, token, { name: "My eggs" });
    await logFood(token, oats.id, "BREAKFAST", 40, "2026-11-20T07:00:00.000Z");
    await logFood(token, oats.id, "BREAKFAST", 50, "2026-11-21T07:00:00.000Z");
    await logFood(token, oats.id, "BREAKFAST", 60, "2026-11-22T07:00:00.000Z");
    await logFood(token, eggs.id, "BREAKFAST", 2, "2026-11-22T07:05:00.000Z");
    await logFood(token, eggs.id, "LUNCH", 3, "2026-11-22T13:00:00.000Z"); // a different meal: must not count

    const res = await request(app).get("/foods/usual?meal=BREAKFAST").set(bearer(token));
    const [first, second] = res.body;
    expect(first.food.name).toBe("My oats");
    expect(first).toMatchObject({ kind: "usual", uses: 3, quantity: 60 });
    expect(second).toMatchObject({ kind: "usual", uses: 1, quantity: 2 });

    const lunch = await request(app).get("/foods/usual?meal=LUNCH").set(bearer(token));
    expect(lunch.body[0]).toMatchObject({ kind: "usual", quantity: 3 });
    expect(lunch.body[0].food.name).toBe("My eggs");
  });

  it("never shows another person's private foods, and refuses a bad meal or a missing sign-in", async () => {
    const a = await registerAndLogin(app);
    const b = await registerAndLogin(app);
    const secret = await createFood(app, a.token, { name: "A's private food" });
    await logFood(a.token, secret.id, "SNACK", 1, "2026-11-22T16:00:00.000Z");
    const res = await request(app).get("/foods/usual?meal=SNACK").set(bearer(b.token));
    expect(JSON.stringify(res.body)).not.toContain("A's private food");
    expect((await request(app).get("/foods/usual?meal=BRUNCH").set(bearer(a.token))).status).toBe(400);
    expect((await request(app).get("/foods/usual").set(bearer(a.token))).status).toBe(400);
    expect((await request(app).get("/foods/usual?meal=LUNCH")).status).toBe(401);
  });
});

describe("quick calories", () => {
  const body = { name: "Office lunch", calories: 650, proteinG: 30, meal: "LUNCH", loggedAt: "2026-11-30T08:00:00.000Z", loggedDate: "2026-11-30" };

  it("logs a number of calories as a normal diary entry that counts everywhere", async () => {
    const { token } = await registerAndLogin(app);
    const created = await request(app).post("/logs/quick").set(bearer(token)).send(body);
    expect(created.status).toBe(201);

    const diary = await request(app).get("/diary?date=2026-11-30").set(bearer(token));
    expect(diary.body.entries).toHaveLength(1);
    expect(diary.body.entries[0]).toMatchObject({ name: "Office lunch", calories: 650, proteinG: 30, source: "QUICK", meal: "LUNCH" });

    const progress = await request(app).get("/progress?from=2026-11-30&to=2026-11-30").set(bearer(token));
    expect(progress.body.days[0].totals.calories).toBe(650);

    expect((await request(app).delete(`/logs/${created.body.id}`).set(bearer(token))).status).toBe(204);
    expect((await request(app).get("/diary?date=2026-11-30").set(bearer(token))).body.entries).toHaveLength(0);
  });

  it("uses a default name, ignores an accidental double press, and rejects silly numbers", async () => {
    const { token } = await registerAndLogin(app);
    const { name: _unused, ...unnamed } = body;
    const first = await request(app).post("/logs/quick").set(bearer(token)).send(unnamed);
    const second = await request(app).post("/logs/quick").set(bearer(token)).send(unnamed);
    expect(first.body.foodNameSnapshot).toBe("Quick calories");
    expect(second.body.id).toBe(first.body.id);

    for (const bad of [{ calories: 0 }, { calories: -50 }, { calories: 6000 }, { calories: "lots" }, { proteinG: -1 }]) {
      const res = await request(app).post("/logs/quick").set(bearer(token)).send({ ...unnamed, ...bad });
      expect(res.status, JSON.stringify(bad)).toBe(400);
    }
    expect((await request(app).post("/logs/quick").send(body)).status).toBe(401);
  });
});
