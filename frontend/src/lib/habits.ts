import { addDays } from "./dates";

export type UsualMeal = "BREAKFAST" | "LUNCH" | "DINNER" | "SNACK";

// Which meal is it, for someone looking at today's diary? Used to put the
// likely next meal first. Hours are the viewer's local time.
export function mealForHour(hour: number): UsualMeal {
  if (hour >= 5 && hour < 10.5) return "BREAKFAST";
  if (hour >= 10.5 && hour < 15) return "LUNCH";
  if (hour >= 15 && hour < 18) return "SNACK";
  if (hour >= 18 && hour < 23) return "DINNER";
  return "SNACK"; // late night and the small hours
}

export interface Streak {
  // Days in a row, counting back from today (or from yesterday if today has no
  // entries yet: the day isn't over, so it doesn't break anything).
  days: number;
}

export function computeStreak(loggedDates: Set<string>, today: string): Streak {
  let cursor = loggedDates.has(today) ? today : addDays(today, -1);
  let days = 0;
  while (loggedDates.has(cursor)) {
    days++;
    cursor = addDays(cursor, -1);
  }
  return { days };
}

export function daysLoggedInLast(loggedDates: Set<string>, today: string, window: number): number {
  let n = 0;
  for (let i = 0; i < window; i++) if (loggedDates.has(addDays(today, -i))) n++;
  return n;
}

interface Totals {
  calories: number;
  proteinG: number;
}
interface Goal {
  calorieTarget: number;
  proteinGTarget: number;
}

export interface Insight {
  id: "over" | "on-target" | "protein";
  title: string;
  body: string;
}

// At most one short, factual note about today. If there is nothing useful to
// say, say nothing: filler is what makes an app feel generic. It never tells
// anyone to eat less or more, only describes where the day stands.
export function insightFor(input: { hour: number; entryCount: number; totals: Totals; goal: Goal | null }): Insight | null {
  const { hour, entryCount, totals, goal } = input;
  if (!goal || entryCount === 0 || !(goal.calorieTarget > 0)) return null;

  const diff = Math.round(totals.calories - goal.calorieTarget);

  if (diff > goal.calorieTarget * 0.1) {
    return {
      id: "over",
      title: `About ${diff.toLocaleString()} kcal over today`,
      body: "One day barely moves the trend. Your average across the week is the number that matters."
    };
  }

  if (Math.abs(diff) <= goal.calorieTarget * 0.05) {
    return { id: "on-target", title: "Right on your target", body: "You're within a few calories of today's goal." };
  }

  if (hour >= 15 && goal.proteinGTarget > 0 && diff < 0) {
    const pct = Math.round((totals.proteinG / goal.proteinGTarget) * 100);
    if (pct < 50) {
      return {
        id: "protein",
        title: `Protein is at ${pct}% of your target`,
        body: `${Math.round(totals.proteinG)} of ${Math.round(goal.proteinGTarget)} g so far, with the evening still ahead. Eggs, dairy, lentils and lean meat are common sources.`
      };
    }
  }

  return null;
}
