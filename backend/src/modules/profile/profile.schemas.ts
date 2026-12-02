import { z } from "zod";
import { ageFromDateOfBirth } from "../calc/calc.service.js";

function isValidTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

// The calorie formulas are only defined for ages 13 to 120, and the service is
// not meant for younger children, so enforce that on every route that stores a
// date of birth, not only where a target happens to be calculated.
const dateOfBirth = z.coerce
  .date()
  .refine((d) => d.getTime() <= Date.now(), "Date of birth can't be in the future")
  .refine((d) => ageFromDateOfBirth(d) >= 13, "You must be at least 13 years of age to use NutriTrack")
  .refine((d) => ageFromDateOfBirth(d) <= 120, "Check your date of birth");
const timezone = z.string().refine(isValidTimezone, "Unknown timezone");

export const updateProfileSchema = z.object({
  body: z.object({
    displayName: z.string().trim().max(60).nullable().optional(),
    dateOfBirth: dateOfBirth.optional(),
    sexForCalc: z.enum(["MALE", "FEMALE"]).optional(),
    heightCm: z.number().positive().min(90).max(260).optional(),
    unitPref: z.enum(["METRIC", "IMPERIAL"]).optional(),
    timezone: timezone.optional(),
    activityLevel: z.enum(["SEDENTARY", "LIGHT", "MODERATE", "ACTIVE", "VERY_ACTIVE"]).optional(),
    goal: z.enum(["LOSE", "MAINTAIN", "GAIN"]).optional(),
    targetWeightKg: z.number().positive().min(20).max(400).nullable().optional()
  })
});

export const goalsForDateSchema = z.object({
  query: z.object({
    date: z.coerce.date()
  })
});

const setupBody = z.object({
  displayName: z.string().trim().max(60).nullable().optional(),
  dateOfBirth,
  sexForCalc: z.enum(["MALE", "FEMALE"]),
  heightCm: z.number().positive().min(90).max(260),
  weightKg: z.number().positive().min(20).max(400),
  activityLevel: z.enum(["SEDENTARY", "LIGHT", "MODERATE", "ACTIVE", "VERY_ACTIVE"]),
  goal: z.enum(["LOSE", "MAINTAIN", "GAIN"]),
  targetWeightKg: z.number().positive().min(20).max(400).nullable().optional(),
  unitPref: z.enum(["METRIC", "IMPERIAL"]).optional(),
  timezone: timezone.optional()
});

export const setupSchema = z.object({ body: setupBody });
export const goalPreviewSchema = z.object({ body: setupBody });

export const manualGoalSchema = z.object({
  body: z
    .object({
      calorieTarget: z.number().min(1200, "Targets below 1,200 kcal a day aren't supported. Please talk to a doctor or dietitian first.").max(10000),
      proteinG: z.number().min(0).max(1000).optional(),
      carbG: z.number().min(0).max(1500).optional(),
      fatG: z.number().min(0).max(600).optional()
    })
    .refine(
      (b) => {
        const given = [b.proteinG, b.carbG, b.fatG].filter((v) => v !== undefined).length;
        return given === 0 || given === 3;
      },
      { message: "Provide all three macro targets, or none to split automatically" }
    )
});
