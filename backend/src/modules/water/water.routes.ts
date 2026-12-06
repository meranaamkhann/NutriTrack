import { z } from "zod";
import { Router } from "express";
import { and, eq } from "drizzle-orm";
import { requireAuth } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { db } from "../../db/client.js";
import { waterLogs } from "../../db/schema.js";
import { loggableDateString, parseLocalDate } from "../../lib/dates.js";

const getSchema = z.object({ query: z.object({ date: loggableDateString }) });
const putSchema = z.object({
  body: z.object({
    date: loggableDateString,
    // 0 clears the day. Capped so a typo can't store something absurd.
    ml: z.number().int().min(0).max(20000)
  })
});

export const waterRouter = Router();
waterRouter.use(requireAuth);

waterRouter.get(
  "/",
  validate(getSchema),
  asyncHandler(async (req, res) => {
    const date = String((req.query as { date: string }).date);
    const [row] = await db
      .select({ ml: waterLogs.ml })
      .from(waterLogs)
      .where(and(eq(waterLogs.userId, req.user!.id), eq(waterLogs.loggedDate, parseLocalDate(date))))
      .limit(1);
    res.status(200).json({ date, ml: row?.ml ?? 0 });
  })
);

// Water is one running total per day, so "set" is the whole API: the app sends
// the new total, and repeating the same request is harmless.
waterRouter.put(
  "/",
  validate(putSchema),
  asyncHandler(async (req, res) => {
    const { date, ml } = req.body as { date: string; ml: number };
    const loggedDate = parseLocalDate(date);
    await db
      .insert(waterLogs)
      .values({ userId: req.user!.id, loggedDate, ml })
      .onConflictDoUpdate({ target: [waterLogs.userId, waterLogs.loggedDate], set: { ml, updatedAt: new Date() } });
    res.status(200).json({ date, ml });
  })
);
