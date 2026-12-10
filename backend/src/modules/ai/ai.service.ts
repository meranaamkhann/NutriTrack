import { eq, and, gte, count } from "drizzle-orm";
import { db } from "../../db/client.js";
import { aiParseRequests, foods, foodLogs, profiles } from "../../db/schema.js";
import { AppError } from "../../utils/AppError.js";
import { localDateInTimezone } from "../../lib/timezone.js";
import { parseLocalDate } from "../../lib/dates.js";
import { buildAiProvider, parseAndValidate } from "./ai.provider.js";
import { env, isProd } from "../../config/env.js";

type MealType = (typeof foodLogs.$inferSelect)["meal"];
type ServingUnit = (typeof foods.$inferSelect)["servingUnit"];

const provider = buildAiProvider();

export async function requestParse(userId: string, rawText: string) {
  // The stub provider exists so development works without a key. In production
  // a missing key should say so, not pretend the user's meal had no food in it.
  if (isProd && !env.ANTHROPIC_API_KEY) {
    throw new AppError("UNAVAILABLE", "Describe a meal isn't available right now. You can still add foods directly.");
  }

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [{ value: countToday }] = await db
    .select({ value: count() })
    .from(aiParseRequests)
    .where(and(eq(aiParseRequests.userId, userId), gte(aiParseRequests.createdAt, since)));

  if (countToday >= env.AI_DAILY_REQUEST_LIMIT_PER_USER) {
    throw new AppError("RATE_LIMITED", "Daily AI parsing limit reached");
  }

  const parsed = await parseAndValidate(provider, rawText);

  const [record] = await db
    .insert(aiParseRequests)
    .values({ userId, rawText, parsedOutput: parsed, accepted: false })
    .returning();

  return { requestId: record.id, items: parsed.items };
}

interface AcceptedItem {
  name: string;
  quantity: number;
  unit: ServingUnit;
  meal: MealType;
  estimatedCalories: number;
  estimatedProteinG: number;
  estimatedCarbG: number;
  estimatedFatG: number;
  loggedAt: Date;
  loggedDate?: string;
}

export async function acceptParse(userId: string, requestId: string, items: AcceptedItem[]) {
  const [request] = await db
    .select()
    .from(aiParseRequests)
    .where(eq(aiParseRequests.id, requestId))
    .limit(1);
  if (!request || request.userId !== userId) throw new AppError("NOT_FOUND", "AI request not found");
  if (request.accepted) throw new AppError("CONFLICT", "This AI request was already accepted");

  const [profile] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
  const timezone = profile?.timezone ?? "UTC";

  return db.transaction(async (tx) => {
    // Claim the request first and atomically, so parallel accepts of the same
    // request can't each create their own copy of the logs.
    const claimed = await tx
      .update(aiParseRequests)
      .set({ accepted: true })
      .where(and(eq(aiParseRequests.id, requestId), eq(aiParseRequests.userId, userId), eq(aiParseRequests.accepted, false)))
      .returning({ id: aiParseRequests.id });
    if (claimed.length === 0) throw new AppError("CONFLICT", "This AI request was already accepted");

    const logs = [];
    for (const item of items) {
      const [food] = await tx
        .insert(foods)
        .values({
          name: item.name,
          servingSize: item.quantity,
          servingUnit: item.unit,
          calories: item.estimatedCalories,
          proteinG: item.estimatedProteinG,
          carbG: item.estimatedCarbG,
          fatG: item.estimatedFatG,
          source: "AI_ESTIMATED",
          ownerId: userId,
          verificationStatus: "UNVERIFIED"
        })
        .returning();

      const [log] = await tx
        .insert(foodLogs)
        .values({
          userId,
          foodId: food.id,
          foodNameSnapshot: food.name,
          caloriesSnapshot: item.estimatedCalories,
          proteinGSnapshot: item.estimatedProteinG,
          carbGSnapshot: item.estimatedCarbG,
          fatGSnapshot: item.estimatedFatG,
          servingUnitSnapshot: item.unit,
          quantity: item.quantity,
          meal: item.meal,
          loggedDate: item.loggedDate ? parseLocalDate(item.loggedDate) : localDateInTimezone(item.loggedAt, timezone),
          loggedAt: item.loggedAt,
          entrySource: "AI_ESTIMATED"
        })
        .returning();
      logs.push(log);
    }

    await tx
      .update(aiParseRequests)
      .set({ parsedOutput: { items } })
      .where(eq(aiParseRequests.id, requestId));

    return logs;
  });
}
