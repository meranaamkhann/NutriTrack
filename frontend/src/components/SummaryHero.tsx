import { Link } from "react-router-dom";
import { kcal } from "../lib/format";
import type { DiaryGoal } from "../lib/types";
import { Badge } from "./ui";
import { CalorieRing } from "./CalorieRing";

interface Totals {
  calories: number;
  proteinG: number;
  carbG: number;
  fatG: number;
}

function Macro({ label, grams, target, color }: { label: string; grams: number; target?: number | null; color: string }) {
  const pct = target ? Math.min((grams / target) * 100, 100) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium text-ink">{label}</span>
        {target ? <span className="text-xs text-ink-soft">{Math.round((grams / target) * 100)}%</span> : null}
      </div>
      <p className="mt-1.5 text-sm text-ink">
        <span className="text-xl font-semibold">{Math.round(grams)}</span>
        <span className="text-ink-soft">{target ? ` of ${Math.round(target)} g` : " g"}</span>
      </p>
      <div
        className="track mt-2.5"
        role="progressbar"
        aria-label={`${label} eaten`}
        aria-valuemin={0}
        aria-valuemax={target ?? undefined}
        aria-valuenow={Math.round(grams)}
      >
        <div style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

export function SummaryHero({ totals, goal }: { totals: Totals; goal: DiaryGoal | null }) {
  const target = goal?.calorieTarget ?? null;
  const remaining = target !== null ? Math.round(target - totals.calories) : null;
  const over = remaining !== null && remaining < 0;

  return (
    <section className="rounded-[1.75rem] border border-line bg-surface p-6 shadow-[0_18px_40px_-24px_rgba(21,58,47,0.28)] md:p-8">
      <div className="flex flex-col items-center gap-8 sm:flex-row sm:gap-10">
        <CalorieRing consumed={totals.calories} target={target}>
          {remaining !== null ? (
            <>
              <span className={`font-display text-[3.5rem] leading-none ${over ? "text-alert" : "text-ink"}`}>{kcal(Math.abs(remaining))}</span>
              <span className="mt-1.5 text-sm text-ink-soft">{over ? "kcal over" : "kcal left"}</span>
            </>
          ) : (
            <>
              <span className="font-display text-[3.5rem] leading-none text-ink">{kcal(totals.calories)}</span>
              <span className="mt-1.5 text-sm text-ink-soft">kcal eaten</span>
            </>
          )}
        </CalorieRing>

        <div className="w-full flex-1">
          {target !== null && remaining !== null ? (
            // The same sum people see in every major tracker: goal minus food equals what's left.
            <dl className="flex items-end justify-between gap-2 border-b border-line pb-5 sm:justify-start sm:gap-5">
              <div>
                <dt className="text-sm text-ink-soft">Goal</dt>
                <dd className="mt-0.5 text-2xl font-semibold">{kcal(target)}</dd>
              </div>
              <span aria-hidden="true" className="pb-0.5 text-2xl text-ink-soft">&minus;</span>
              <div>
                <dt className="text-sm text-ink-soft">Food</dt>
                <dd className="mt-0.5 text-2xl font-semibold">{kcal(totals.calories)}</dd>
              </div>
              <span aria-hidden="true" className="pb-0.5 text-2xl text-ink-soft">=</span>
              <div>
                <dt className="text-sm text-ink-soft">{over ? "Over" : "Remaining"}</dt>
                <dd className={`mt-0.5 text-2xl font-semibold ${over ? "text-alert" : "text-pine"}`}>{kcal(Math.abs(remaining))}</dd>
              </div>
            </dl>
          ) : (
            <p className="border-b border-line pb-5 text-sm text-ink-soft">
              Set a daily target to see how much you have left and how your macros compare.
            </p>
          )}
          <div className="mt-5 grid grid-cols-3 gap-5">
            <Macro label="Protein" grams={totals.proteinG} target={goal?.proteinGTarget} color="var(--color-pine)" />
            <Macro label="Carbs" grams={totals.carbG} target={goal?.carbGTarget} color="var(--color-ochre)" />
            <Macro label="Fat" grams={totals.fatG} target={goal?.fatGTarget} color="var(--color-slate)" />
          </div>
        </div>
      </div>

      <div className="mt-7 flex items-center gap-3 text-sm">
        {goal ? (
          <>
            <Badge tone="neutral">{goal.source === "MANUAL" ? "Your own target" : "Calculated estimate"}</Badge>
            <Link to="/settings?tab=targets" className="font-medium text-pine underline underline-offset-4 hover:text-pine-deep">
              Change
            </Link>
          </>
        ) : (
          <Link to="/setup" className="rounded-xl bg-pine px-5 py-2.5 text-sm font-semibold text-on-pine hover:bg-pine-deep">
            Set your daily target
          </Link>
        )}
      </div>
    </section>
  );
}
