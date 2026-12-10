import { eq, and } from "drizzle-orm";
import { createHash } from "node:crypto";
import { db } from "../../db/client.js";
import { foodLogs, foods, profiles, recipeLogs } from "../../db/schema.js";
import { AppError } from "../../utils/AppError.js";
import { localDateInTimezone } from "../../lib/timezone.js";
import { assertSnapshotsFit } from "../../lib/numeric.js";
import { parseLocalDate } from "../../lib/dates.js";
import { isUniqueViolation } from "../../lib/dbErrors.js";

type MealType = (typeof foodLogs.$inferSelect)["meal"];

interface CreateLogInput {
  foodId: string;
  quantity: number;
  meal: MealType;
  customMealLabel?: string;
  loggedAt: Date;
  loggedDate?: string;
  idempotencyKey?: string;
}

export async function createFoodLog(userId: string, input: CreateLogInput) {
  const idempotencyKey =
    input.idempotencyKey ??
    createHash("sha256")
      .update(`${userId}:${input.foodId}:${input.quantity}:${input.meal}:${input.loggedDate ?? ""}:${Math.floor(Date.now() / 5000)}`)
      .digest("hex");

  const food = await lookUpAccessibleFood(userId, input.foodId);
  const [profile] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
  const timezone = profile?.timezone ?? "UTC";
  const ratio = input.quantity / Number(food.servingSize);
  assertSnapshotsFit([
    Number(food.calories) * ratio,
    Number(food.proteinG) * ratio,
    Number(food.carbG) * ratio,
    Number(food.fatG) * ratio
  ]);

  try {
    const [created] = await db
      .insert(foodLogs)
      .values({
        userId,
        foodId: food.id,
        foodNameSnapshot: food.name,
        caloriesSnapshot: round2(Number(food.calories) * ratio),
        proteinGSnapshot: round2(Number(food.proteinG) * ratio),
        carbGSnapshot: round2(Number(food.carbG) * ratio),
        fatGSnapshot: round2(Number(food.fatG) * ratio),
        servingUnitSnapshot: food.servingUnit,
        quantity: input.quantity,
        meal: input.meal,
        customMealLabel: input.customMealLabel,
        loggedDate: input.loggedDate ? parseLocalDate(input.loggedDate) : localDateInTimezone(input.loggedAt, timezone),
        loggedAt: input.loggedAt,
        entrySource: "MANUAL",
        idempotencyKey
      })
      .returning();
    return created;
  } catch (err) {
    if (!isUniqueViolation(err)) throw err;
    const [existing] = await db
      .select()
      .from(foodLogs)
      .where(and(eq(foodLogs.userId, userId), eq(foodLogs.idempotencyKey, idempotencyKey)))
      .limit(1);
    if (existing) return existing;
    throw err;
  }
}

async function lookUpAccessibleFood(userId: string, foodId: string) {
  const [food] = await db.select().from(foods).where(eq(foods.id, foodId)).limit(1);
  if (!food) throw new AppError("NOT_FOUND", "Food not found");
  if (food.ownerId && food.ownerId !== userId) {
    throw new AppError("FORBIDDEN", "You do not have access to this food");
  }
  return food;
}

export async function updateFoodLog(
  userId: string,
  logId: string,
  patch: { quantity?: number; meal?: MealType; customMealLabel?: string; loggedAt?: Date }
) {
  const [existing] = await db.select().from(foodLogs).where(eq(foodLogs.id, logId)).limit(1);
  if (!existing || existing.userId !== userId) throw new AppError("NOT_FOUND", "Log entry not found");

  const data: Partial<typeof foodLogs.$inferInsert> = { ...patch };

  if (patch.quantity !== undefined) {
    const originalQuantity = Number(existing.quantity);
    const ratio = patch.quantity / originalQuantity;
    data.caloriesSnapshot = round2(Number(existing.caloriesSnapshot) * ratio);
    data.proteinGSnapshot = round2(Number(existing.proteinGSnapshot) * ratio);
    data.carbGSnapshot = round2(Number(existing.carbGSnapshot) * ratio);
    data.fatGSnapshot = round2(Number(existing.fatGSnapshot) * ratio);
    assertSnapshotsFit([data.caloriesSnapshot, data.proteinGSnapshot, data.carbGSnapshot, data.fatGSnapshot]);
  }

  if (patch.loggedAt !== undefined) {
    const [profile] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
    data.loggedDate = localDateInTimezone(patch.loggedAt, profile?.timezone ?? "UTC");
  }

  const [updated] = await db.update(foodLogs).set(data).where(eq(foodLogs.id, logId)).returning();
  return updated;
}

export async function deleteFoodLog(userId: string, logId: string) {
  const [existing] = await db.select().from(foodLogs).where(eq(foodLogs.id, logId)).limit(1);
  if (!existing || existing.userId !== userId) throw new AppError("NOT_FOUND", "Log entry not found");
  await db.delete(foodLogs).where(eq(foodLogs.id, logId));
}

export async function listLogsForDate(userId: string, date: string | Date, timezone: string) {
  const localDate = typeof date === "string" ? parseLocalDate(date) : localDateInTimezone(date, timezone);
  return db
    .select()
    .from(foodLogs)
    .where(and(eq(foodLogs.userId, userId), eq(foodLogs.loggedDate, localDate)))
    .orderBy(foodLogs.loggedAt);
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

const DAY_MS = 24 * 60 * 60 * 1000;

// Copies are made from what was *logged* (the stored snapshots), not from the
// food's current values, so a copied day matches the original even if a food
// was edited since. Each source entry is copied at most once per destination
// day, so pressing the button twice cannot double a day.
export async function copyDay(userId: string, input: { fromDate: string; toDate: string; meal?: MealType }) {
  const from = parseLocalDate(input.fromDate);
  const to = parseLocalDate(input.toDate);
  const shift = to.getTime() - from.getTime();

  return db.transaction(async (tx) => {
    const foodConds = [eq(foodLogs.userId, userId), eq(foodLogs.loggedDate, from)];
    const recipeConds = [eq(recipeLogs.userId, userId), eq(recipeLogs.loggedDate, from)];
    if (input.meal) {
      foodConds.push(eq(foodLogs.meal, input.meal));
      recipeConds.push(eq(recipeLogs.meal, input.meal));
    }
    const sourceFoods = await tx.select().from(foodLogs).where(and(...foodConds));
    const sourceRecipes = await tx.select().from(recipeLogs).where(and(...recipeConds));

    let copied = 0;

    if (sourceFoods.length > 0) {
      const inserted = await tx
        .insert(foodLogs)
        .values(
          sourceFoods.map((l) => ({
            userId,
            foodId: l.foodId,
            foodNameSnapshot: l.foodNameSnapshot,
            caloriesSnapshot: l.caloriesSnapshot,
            proteinGSnapshot: l.proteinGSnapshot,
            carbGSnapshot: l.carbGSnapshot,
            fatGSnapshot: l.fatGSnapshot,
            servingUnitSnapshot: l.servingUnitSnapshot,
            quantity: l.quantity,
            meal: l.meal,
            customMealLabel: l.customMealLabel,
            loggedDate: to,
            loggedAt: new Date(l.loggedAt.getTime() + shift),
            entrySource: l.entrySource,
            idempotencyKey: `copy:${input.toDate}:${l.id}`
          }))
        )
        .onConflictDoNothing()
        .returning({ id: foodLogs.id });
      copied += inserted.length;
    }

    if (sourceRecipes.length > 0) {
      const inserted = await tx
        .insert(recipeLogs)
        .values(
          sourceRecipes.map((l) => ({
            userId,
            recipeId: l.recipeId,
            recipeNameSnapshot: l.recipeNameSnapshot,
            caloriesSnapshot: l.caloriesSnapshot,
            proteinGSnapshot: l.proteinGSnapshot,
            carbGSnapshot: l.carbGSnapshot,
            fatGSnapshot: l.fatGSnapshot,
            servingsConsumed: l.servingsConsumed,
            meal: l.meal,
            loggedDate: to,
            loggedAt: new Date(l.loggedAt.getTime() + shift),
            idempotencyKey: `copy:${input.toDate}:${l.id}`
          }))
        )
        .onConflictDoNothing()
        .returning({ id: recipeLogs.id });
      copied += inserted.length;
    }

    return { copied, available: sourceFoods.length + sourceRecipes.length };
  });
}

export async function quickAddLog(
  userId: string,
  input: {
    name?: string;
    calories: number;
    proteinG?: number;
    carbG?: number;
    fatG?: number;
    meal: MealType;
    customMealLabel?: string;
    loggedAt: Date;
    loggedDate?: string;
  }
) {
  const name = input.name?.trim() || "Quick calories";
  const idempotencyKey = createHash("sha256")
    .update(`${userId}:quick:${name}:${input.calories}:${input.proteinG ?? 0}:${input.carbG ?? 0}:${input.fatG ?? 0}:${input.meal}:${input.loggedDate ?? ""}:${Math.floor(Date.now() / 5000)}`)
    .digest("hex");
  const [profile] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
  const timezone = profile?.timezone ?? "UTC";
  assertSnapshotsFit([input.calories, input.proteinG ?? 0, input.carbG ?? 0, input.fatG ?? 0]);

  try {
    const [created] = await db
      .insert(foodLogs)
      .values({
        userId,
        foodId: null,
        foodNameSnapshot: name,
        caloriesSnapshot: round2(input.calories),
        proteinGSnapshot: round2(input.proteinG ?? 0),
        carbGSnapshot: round2(input.carbG ?? 0),
        fatGSnapshot: round2(input.fatG ?? 0),
        servingUnitSnapshot: "PIECE",
        quantity: 1,
        meal: input.meal,
        customMealLabel: input.customMealLabel,
        loggedDate: input.loggedDate ? parseLocalDate(input.loggedDate) : localDateInTimezone(input.loggedAt, timezone),
        loggedAt: input.loggedAt,
        entrySource: "QUICK",
        idempotencyKey
      })
      .returning();
    return created;
  } catch (err) {
    if (!isUniqueViolation(err)) throw err;
    const [existing] = await db
      .select()
      .from(foodLogs)
      .where(and(eq(foodLogs.userId, userId), eq(foodLogs.idempotencyKey, idempotencyKey)))
      .limit(1);
    if (existing) return existing;
    throw err;
  }
}
