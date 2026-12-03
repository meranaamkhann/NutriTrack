import type { DiaryEntry, MealType } from "../../lib/types";
import { kcal } from "../../lib/format";
import { Icon } from "../icons";
import { EntryRow } from "./EntryRow";
import { MEAL_LABELS } from "./meals";

export function MealSection({
  meal,
  entries,
  onAdd,
  onRemove,
  canAdd = true
}: {
  meal: MealType;
  entries: DiaryEntry[];
  onAdd: (meal: MealType) => void;
  canAdd?: boolean;
  onRemove: (entry: DiaryEntry) => void;
}) {
  const subtotal = entries.reduce((sum, e) => sum + e.calories, 0);
  return (
    <section className="rounded-2xl border border-line bg-surface">
      <header className="flex items-center justify-between gap-3 px-5 py-4">
        <div className="flex items-baseline gap-3">
          <h3 className="text-base font-semibold text-ink">{MEAL_LABELS[meal]}</h3>
          <p className={`text-sm ${entries.length === 0 ? "text-ink-soft" : "font-medium text-ink"}`}>
            {entries.length === 0 ? "Nothing yet" : `${kcal(subtotal)} kcal`}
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
    </section>
  );
}
