import { kcal } from "../lib/format";
import { macroSplit, type MacroTotals } from "../lib/nutrition";

const round1 = (n: number) => (Math.round(n * 10) / 10).toString();

export function NutritionLabel({ totals, caption, fiberG }: { totals: MacroTotals; caption?: string; fiberG?: number | null }) {
  const split = macroSplit(totals);
  const rows = [
    { label: "Protein", grams: totals.proteinG, pct: split.protein, color: "var(--color-pine)" },
    { label: "Carbs", grams: totals.carbG, pct: split.carbs, color: "var(--color-ochre)" },
    { label: "Fat", grams: totals.fatG, pct: split.fat, color: "var(--color-slate)" }
  ];
  return (
    <div className="rounded-2xl bg-wash p-5">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <p className="text-sm text-ink-soft">{caption ?? "Nutrition"}</p>
          <p className="font-display text-5xl leading-none">
            {kcal(totals.calories)} <span className="font-sans text-base text-ink-soft">kcal</span>
          </p>
        </div>
      </div>
      <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-line" role="img" aria-label={`Calories from protein ${split.protein}%, carbs ${split.carbs}%, fat ${split.fat}%`}>
        {rows.map((r) => (
          <div key={r.label} style={{ width: `${r.pct}%`, background: r.color }} />
        ))}
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-3">
        {rows.map((r) => (
          <div key={r.label}>
            <dt className="flex items-center gap-1.5 text-sm text-ink-soft">
              <span className="h-2 w-2 rounded-full" style={{ background: r.color }} />
              {r.label}
            </dt>
            <dd className="mt-0.5 text-lg font-semibold">{round1(r.grams)} g</dd>
            <dd className="text-xs text-ink-soft">{r.pct}% of calories</dd>
          </div>
        ))}
      </dl>
      {fiberG != null && fiberG > 0 && (
        <p className="mt-4 border-t border-line pt-3 text-sm text-ink-soft">
          Fiber <span className="font-semibold text-ink">{round1(fiberG)} g</span>
        </p>
      )}
    </div>
  );
}
