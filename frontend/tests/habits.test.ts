import { describe, expect, it } from "vitest";
import { computeStreak, daysLoggedInLast, insightFor, mealForHour } from "../src/lib/habits";

const set = (...d: string[]) => new Set(d);

describe("streak", () => {
  it("counts consecutive days ending today", () => {
    expect(computeStreak(set("2026-12-04", "2026-12-05", "2026-12-06"), "2026-12-06").days).toBe(3);
  });
  it("does not lose the streak just because today has no entries yet", () => {
    expect(computeStreak(set("2026-12-04", "2026-12-05"), "2026-12-06").days).toBe(2);
  });
  it("stops at the first gap", () => {
    expect(computeStreak(set("2026-12-01", "2026-12-02", "2026-12-05", "2026-12-06"), "2026-12-06").days).toBe(2);
  });
  it("is zero when nothing was logged today or yesterday", () => {
    expect(computeStreak(set("2026-12-01"), "2026-12-06").days).toBe(0);
    expect(computeStreak(set(), "2026-12-06").days).toBe(0);
  });
  it("works across a month boundary", () => {
    expect(computeStreak(set("2026-11-29", "2026-11-30", "2026-12-01"), "2026-12-01").days).toBe(3);
  });
  it("counts days logged in a window", () => {
    expect(daysLoggedInLast(set("2026-12-06", "2026-12-04", "2026-11-20"), "2026-12-06", 7)).toBe(2);
  });
});

describe("current meal", () => {
  it.each([
    [7, "BREAKFAST"],
    [10.4, "BREAKFAST"],
    [10.5, "LUNCH"],
    [13, "LUNCH"],
    [16, "SNACK"],
    [19, "DINNER"],
    [22.9, "DINNER"],
    [23.5, "SNACK"],
    [3, "SNACK"]
  ])("at %s o'clock it is %s", (hour, meal) => {
    expect(mealForHour(hour)).toBe(meal);
  });
});

describe("insights", () => {
  const goal = { calorieTarget: 2000, proteinGTarget: 150 };
  const make = (calories: number, proteinG: number, hour = 12, entryCount = 3) => insightFor({ hour, entryCount, totals: { calories, proteinG }, goal });

  it("says nothing before anything is logged, or with no target", () => {
    expect(make(0, 0, 12, 0)).toBeNull();
    expect(insightFor({ hour: 12, entryCount: 2, totals: { calories: 900, proteinG: 40 }, goal: null })).toBeNull();
  });
  it("describes going over without judging it", () => {
    const i = make(2400, 100)!;
    expect(i.id).toBe("over");
    expect(i.title).toContain("400");
    expect(i.body).not.toMatch(/bad|fail|cheat|guilt|should/i);
  });
  it("notes when you're close to target", () => {
    expect(make(1960, 140)?.id).toBe("on-target");
  });
  it("points out low protein only in the afternoon or later, and only if there's room left in the day", () => {
    expect(make(900, 30, 16)?.id).toBe("protein");
    expect(make(900, 30, 11)).toBeNull(); // too early to say
    expect(make(900, 100, 16)).toBeNull(); // protein is fine
  });
  it("never nudges anyone to eat more calories", () => {
    for (const hour of [9, 14, 20]) for (const cal of [300, 800, 1200]) {
      const i = make(cal, 80, hour);
      if (i) expect(`${i.title} ${i.body}`).not.toMatch(/eat more|not enough|too little|under/i);
    }
  });
});
