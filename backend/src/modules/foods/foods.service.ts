import { eq, and, or, isNull, ilike, desc, sql, gte, inArray } from "drizzle-orm";
import { db } from "../../db/client.js";
import { foods, foodLogs, recipeIngredients } from "../../db/schema.js";
import { AppError } from "../../utils/AppError.js";
import { escapeLike } from "../../lib/numeric.js";

type FoodInsert = Omit<typeof foods.$inferInsert, "ownerId" | "source" | "verificationStatus">;
type FoodPatch = Partial<FoodInsert>;

export async function createFood(userId: string, data: FoodInsert) {
  const [created] = await db
    .insert(foods)
    .values({ ...data, ownerId: userId, source: "USER", verificationStatus: "UNVERIFIED" })
    .returning();
  return created;
}

export async function updateFood(userId: string, foodId: string, patch: FoodPatch) {
  const [food] = await db.select().from(foods).where(eq(foods.id, foodId)).limit(1);
  if (!food) throw new AppError("NOT_FOUND", "Food not found");
  if (food.ownerId !== userId) throw new AppError("FORBIDDEN", "You do not own this food");

  const [updated] = await db
    .update(foods)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(foods.id, foodId))
    .returning();
  return updated;
}

export async function deleteFood(userId: string, foodId: string) {
  const [food] = await db.select().from(foods).where(eq(foods.id, foodId)).limit(1);
  if (!food) throw new AppError("NOT_FOUND", "Food not found");
  if (food.ownerId !== userId) throw new AppError("FORBIDDEN", "You do not own this food");

  const [usedInRecipe] = await db
    .select()
    .from(recipeIngredients)
    .where(eq(recipeIngredients.foodId, foodId))
    .limit(1);
  if (usedInRecipe) {
    throw new AppError("CONFLICT", "This food is used in a recipe; remove it from the recipe first");
  }
  await db.delete(foods).where(eq(foods.id, foodId));
}

export async function searchFoods(userId: string, opts: { q?: string; limit: number }) {
  const ownership = or(eq(foods.ownerId, userId), isNull(foods.ownerId));
  const where = opts.q ? and(ownership, ilike(foods.name, `%${escapeLike(opts.q)}%`)) : ownership;

  if (!opts.q) return db.select().from(foods).where(where).orderBy(foods.name).limit(opts.limit);

  // With a big food database, "contains" matches alone bury the obvious result.
  // Exact name first, then names that start with the search, then shorter names
  // (plain "Apple" before "Apple pie filling, canned"), then alphabetical.
  const q = opts.q.toLowerCase();
  return db
    .select()
    .from(foods)
    .where(where)
    .orderBy(
      sql`(lower(${foods.name}) = ${q}) desc`,
      sql`(lower(${foods.name}) like ${escapeLike(q) + "%"}) desc`,
      sql`length(${foods.name})`,
      foods.name
    )
    .limit(opts.limit);
}

export async function getFoodById(userId: string, foodId: string) {
  const [food] = await db.select().from(foods).where(eq(foods.id, foodId)).limit(1);
  if (!food) throw new AppError("NOT_FOUND", "Food not found");
  if (food.ownerId && food.ownerId !== userId) {
    throw new AppError("FORBIDDEN", "You do not have access to this food");
  }
  return food;
}

export async function recentFoods(userId: string, limit = 10) {
  const rows = await db
    .select({ food: foods })
    .from(foodLogs)
    .innerJoin(foods, eq(foodLogs.foodId, foods.id))
    .where(and(eq(foodLogs.userId, userId), or(isNull(foods.ownerId), eq(foods.ownerId, userId))))
    .orderBy(desc(foodLogs.loggedAt))
    .limit(100);

  const seen = new Set<string>();
  const result = [];
  for (const { food } of rows) {
    if (seen.has(food.id)) continue;
    seen.add(food.id);
    result.push(food);
    if (result.length >= limit) break;
  }
  return result;
}

type Meal = "BREAKFAST" | "LUNCH" | "DINNER" | "SNACK";

// What a new person sees before they have any history: ordinary, common choices
// for each meal, in a typical portion. Matched by name against the starter
// database; any that aren't there are simply left out.
const STARTERS: Record<Meal, { name: string; quantity: number }[]> = {
  BREAKFAST: [
    { name: "Egg, whole, boiled", quantity: 2 },
    { name: "Banana", quantity: 1 },
    { name: "Oats, rolled, dry", quantity: 40 },
    { name: "Idli", quantity: 2 },
    { name: "Bread, whole wheat", quantity: 2 }
  ],
  LUNCH: [
    { name: "Rice, white, cooked", quantity: 150 },
    { name: "Roti / chapati, whole wheat", quantity: 2 },
    { name: "Dal (lentils), cooked", quantity: 150 },
    { name: "Chicken breast, cooked, skinless", quantity: 120 }
  ],
  DINNER: [
    { name: "Roti / chapati, whole wheat", quantity: 2 },
    { name: "Dal (lentils), cooked", quantity: 150 },
    { name: "Paneer", quantity: 100 },
    { name: "Rice, white, cooked", quantity: 150 }
  ],
  SNACK: [
    { name: "Apple", quantity: 1 },
    { name: "Almonds", quantity: 30 },
    { name: "Banana", quantity: 1 },
    { name: "Greek yogurt, plain, non-fat", quantity: 150 }
  ]
};

export interface UsualFood {
  food: typeof foods.$inferSelect;
  quantity: number;
  // "usual": you have logged it for this meal before. "starter": a common choice.
  kind: "usual" | "starter";
  uses: number;
}

// The foods someone logs most for a given meal, each with the amount they used
// last time, so logging it again is one tap. Looks at the last 90 days. If there
// isn't enough history, common starter choices fill the remaining places.
export async function usualFoods(userId: string, meal: Meal, limit = 6): Promise<UsualFood[]> {
  const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
  const rows = await db
    .select({ food: foods, quantity: foodLogs.quantity, loggedAt: foodLogs.loggedAt })
    .from(foodLogs)
    .innerJoin(foods, eq(foodLogs.foodId, foods.id))
    .where(
      and(
        eq(foodLogs.userId, userId),
        eq(foodLogs.meal, meal),
        gte(foodLogs.loggedAt, since),
        or(isNull(foods.ownerId), eq(foods.ownerId, userId))
      )
    )
    .orderBy(desc(foodLogs.loggedAt))
    .limit(500);

  const byFood = new Map<string, UsualFood & { last: number }>();
  for (const r of rows) {
    const existing = byFood.get(r.food.id);
    if (existing) existing.uses += 1; // rows are newest first, so the first one seen holds the latest amount
    else byFood.set(r.food.id, { food: r.food, quantity: Number(r.quantity), kind: "usual", uses: 1, last: r.loggedAt.getTime() });
  }
  const usual: UsualFood[] = [...byFood.values()]
    .sort((a, b) => b.uses - a.uses || b.last - a.last)
    .slice(0, limit)
    .map(({ last: _last, ...rest }) => rest);

  if (usual.length >= limit) return usual;

  const names = STARTERS[meal].map((s) => s.name);
  const starters = await db
    .select()
    .from(foods)
    .where(and(isNull(foods.ownerId), inArray(foods.name, names)));
  const have = new Set(usual.map((u) => u.food.id));
  const filler: UsualFood[] = [];
  for (const s of STARTERS[meal]) {
    const food = starters.find((f) => f.name === s.name);
    if (food && !have.has(food.id)) filler.push({ food, quantity: s.quantity, kind: "starter", uses: 0 });
  }
  return [...usual, ...filler].slice(0, limit);
}
