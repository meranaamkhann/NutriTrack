/* oxlint-disable react/immutability, react/globals -- test probe records the hook value from inside a rendered component */
import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { NutritionLabel } from "../src/components/NutritionLabel";
import { macroSplit } from "../src/lib/nutrition";
import { applyTheme, useTheme } from "../src/lib/theme";

describe("nutrition label", () => {
  it("splits calories using 4 kcal per gram of protein and carbs and 9 for fat", () => {
    // 10 g protein (40) + 10 g carbs (40) + 10 g fat (90) = 170 kcal
    expect(macroSplit({ calories: 170, proteinG: 10, carbG: 10, fatG: 10 })).toEqual({ protein: 24, carbs: 24, fat: 53 });
  });

  it("shows zeros instead of NaN when a food has no macros", () => {
    expect(macroSplit({ calories: 0, proteinG: 0, carbG: 0, fatG: 0 })).toEqual({ protein: 0, carbs: 0, fat: 0 });
  });

  it("describes the split for screen readers", () => {
    render(<NutritionLabel totals={{ calories: 170, proteinG: 10, carbG: 10, fatG: 10 }} />);
    expect(screen.getByRole("img", { name: /protein 24%, carbs 24%, fat 53%/i })).toBeTruthy();
  });
});

describe("theme", () => {
  beforeEach(() => {
    localStorage.clear();
    applyTheme("system");
  });

  it("remembers an explicit choice, and goes back to following the system", () => {
    let api!: ReturnType<typeof useTheme>;
    function Probe() {
      api = useTheme();
      return null;
    }
    render(<Probe />);
    act(() => api.choose("dark"));
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(localStorage.getItem("nt_theme")).toBe("dark");
    act(() => api.choose("system"));
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
    expect(localStorage.getItem("nt_theme")).toBeNull();
  });
});
