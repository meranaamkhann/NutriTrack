import { mealForHour } from "../../lib/habits";
import type { MealType } from "../../lib/types";

export const MEALS: MealType[] = ["BREAKFAST", "LUNCH", "DINNER", "SNACK"];

export const MEAL_LABELS: Record<MealType, string> = {
  BREAKFAST: "Breakfast",
  LUNCH: "Lunch",
  DINNER: "Dinner",
  SNACK: "Snacks",
  CUSTOM: "Other"
};

// Which meal to suggest by default, from the time of day.
export function defaultMealForNow(): MealType {
  const now = new Date();
  return mealForHour(now.getHours() + now.getMinutes() / 60);
}
