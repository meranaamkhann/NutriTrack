import { z } from "zod";
import { instantNotFarFuture, loggableDateString, localDateString } from "../../lib/dates.js";

export const createLogSchema = z.object({
  body: z.object({
    foodId: z.string().uuid(),
    quantity: z.number().positive().max(100000),
    meal: z.enum(["BREAKFAST", "LUNCH", "DINNER", "SNACK", "CUSTOM"]),
    customMealLabel: z.string().trim().max(60).optional(),
    loggedAt: instantNotFarFuture,
    loggedDate: loggableDateString.optional(),
    idempotencyKey: z.string().min(1).max(128).optional()
  })
});

export const updateLogSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: z.object({
    quantity: z.number().positive().max(100000).optional(),
    meal: z.enum(["BREAKFAST", "LUNCH", "DINNER", "SNACK", "CUSTOM"]).optional(),
    customMealLabel: z.string().trim().max(60).optional(),
    loggedAt: instantNotFarFuture.optional()
  })
});

export const logIdParamSchema = z.object({
  params: z.object({ id: z.string().uuid() })
});

// Either a calendar day ("2026-11-30", used as-is) or an instant (turned into
// the user's local day). A bare day must NOT be parsed as midnight UTC and then
// shifted into the user's timezone, which lands on the wrong day for anyone
// west of UTC.
export const listLogsSchema = z.object({
  query: z.object({
    date: z.union([localDateString, z.coerce.date()])
  })
});

// "Quick add": log a number of calories without finding a food first. Saved
// as a normal diary entry (with no linked food), so it counts everywhere.
export const quickLogSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1).max(100).optional(),
    calories: z.number().positive().max(5000),
    proteinG: z.number().min(0).max(500).optional(),
    carbG: z.number().min(0).max(1000).optional(),
    fatG: z.number().min(0).max(500).optional(),
    meal: z.enum(["BREAKFAST", "LUNCH", "DINNER", "SNACK", "CUSTOM"]),
    customMealLabel: z.string().trim().max(60).optional(),
    loggedAt: instantNotFarFuture,
    loggedDate: loggableDateString.optional()
  })
});

// Copy everything logged on one day onto another (usually "yesterday" onto
// "today"), optionally for a single meal.
export const copyDaySchema = z.object({
  body: z
    .object({
      fromDate: localDateString,
      toDate: loggableDateString,
      meal: z.enum(["BREAKFAST", "LUNCH", "DINNER", "SNACK", "CUSTOM"]).optional()
    })
    .refine((b) => b.fromDate !== b.toDate, { message: "Choose two different days", path: ["toDate"] })
});
