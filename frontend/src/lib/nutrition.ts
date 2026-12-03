export interface MacroTotals {
  calories: number;
  proteinG: number;
  carbG: number;
  fatG: number;
}

const KCAL_PER_G = { protein: 4, carb: 4, fat: 9 };

// Where the calories come from: protein and carbs are 4 kcal per gram, fat 9.
export function macroSplit(t: MacroTotals) {
  const p = t.proteinG * KCAL_PER_G.protein;
  const c = t.carbG * KCAL_PER_G.carb;
  const f = t.fatG * KCAL_PER_G.fat;
  const sum = p + c + f;
  if (sum <= 0) return { protein: 0, carbs: 0, fat: 0 };
  return { protein: Math.round((p / sum) * 100), carbs: Math.round((c / sum) * 100), fat: Math.round((f / sum) * 100) };
}
