import type { DiaryEntry, MealType } from "../../lib/types";
import { kcal } from "../../lib/format";
import { Icon } from "../icons";
import { EntryRow } from "./EntryRow";
import { UsualChips } from "./UsualChips";
import { MEAL_LABELS } from "./meals";

export function MealSection({
  meal,
  entries,
  date,
  onAdd,
  onRemove,
  isNow = false,
  canAdd = true
}: {
  meal: MealType;
  entries: DiaryEntry[];
  date: string;
  onAdd: (meal: MealType) => void;
  canAdd?: boolean;
  // True for the meal that fits the time of day, when looking at today. It gets
  // one-tap suggestions and a little more presence than the others.
  isNow?: boolean;
  onRemove: (entry: DiaryEntry) => void;
}) {
  const subtotal = entries.reduce((sum, e) => sum + e.calories, 0);
  return (
    <section className={`rounded-2xl border bg-surface ${isNow ? "border-pine/40 shadow-[0_0_0_3px_color-mix(in_oklab,var(--color-pine)_8%,transparent)]" : "border-line"}`}>
      <header className="flex items-center justify-between gap-3 px-5 py-4">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h3 className="text-base font-semibold text-ink">{MEAL_LABELS[meal]}</h3>
          {isNow && <span className="rounded-full bg-mark px-2 py-0.5 text-xs font-medium text-pine">Now</span>}
          <p className={`text-sm ${entries.length === 0 ? "text-ink-soft" : "font-medium text-ink"}`}>
            {entries.length === 0 ? (isNow ? "" : "Nothing yet") : `${kcal(subtotal)} kcal`}
          </p>
        </div>
        {canAdd && (
          <button
            onClick={() => onAdd(meal)}
            aria-label={`Add to ${MEAL_LABELS[meal]}`}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-mark text-pine transition-colors hover:bg-pine hover:text-on-pine"
          >
            <Icon name="plus" size={18} />
          </button>
        )}
      </header>
      {entries.length > 0 && (
        <div className="divide-y divide-line border-t border-line">
          {entries.map((entry) => (
            <EntryRow key={`${entry.kind}-${entry.id}`} entry={entry} onRemove={() => onRemove(entry)} />
          ))}
        </div>
      )}
      {isNow && meal !== "CUSTOM" && (
        <div className={entries.length > 0 ? "border-t border-line pt-4" : ""}>
          <UsualChips meal={meal} date={date} />
        </div>
      )}
    </section>
  );
}
