import { ApiError } from "../../lib/api";
import { loggedAtFor } from "../../lib/dates";
import { formatAmount, kcal } from "../../lib/format";
import { useAddFoodLog, useUndoLog, useUsualFoods } from "../../lib/queries";
import { useToast } from "../../lib/toast";
import type { MealType } from "../../lib/types";
import { FoodTile } from "../FoodTile";
import { MEAL_LABELS } from "./meals";

type UsualMeal = Exclude<MealType, "CUSTOM">;

// One-tap logging: the foods you log most for this meal, each with the amount
// you used last time. Tap once and it's in the diary; "Undo" is right there.
// People with no history yet see common choices instead.
export function UsualChips({ meal, date }: { meal: UsualMeal; date: string }) {
  const usual = useUsualFoods(meal);
  const add = useAddFoodLog();
  const undo = useUndoLog();
  const { push } = useToast();
  const items = usual.data ?? [];
  if (items.length === 0) return null;

  const allStarters = items.every((i) => i.kind === "starter");

  return (
    <div className="px-5 pb-5">
      <p className="mb-2.5 text-xs text-ink-soft">{allStarters ? `Common for ${MEAL_LABELS[meal].toLowerCase()}, one tap to add` : "Your usual, one tap to add"}</p>
      <div className="flex flex-wrap gap-2">
        {items.map(({ food, quantity }) => {
          const calories = (Number(food.calories) * quantity) / Number(food.servingSize);
          return (
            <button
              key={food.id}
              type="button"
              disabled={add.isPending}
              onClick={() =>
                add.mutate(
                  { foodId: food.id, quantity, meal, loggedAt: loggedAtFor(date), loggedDate: date, idempotencyKey: crypto.randomUUID() },
                  {
                    onSuccess: (log) =>
                      push("success", `Added ${food.name.split(",")[0]} to ${MEAL_LABELS[meal].toLowerCase()}`, {
                        label: "Undo",
                        onClick: () => undo.mutate((log as { id: string }).id)
                      }),
                    onError: (err) => push("error", err instanceof ApiError ? err.message : "Could not add that")
                  }
                )
              }
              className="flex items-center gap-2.5 rounded-xl border border-line bg-surface py-2 pl-2 pr-3.5 text-left transition-colors hover:border-pine/50 hover:bg-mark-tint disabled:opacity-60"
              aria-label={`Add ${food.name}, ${formatAmount(quantity, food.servingUnit)}, to ${MEAL_LABELS[meal].toLowerCase()}`}
            >
              <FoodTile name={food.name} size={32} />
              <span className="min-w-0">
                <span className="block max-w-[12rem] truncate text-sm font-medium">{food.name}</span>
                <span className="block text-xs text-ink-soft">
                  {formatAmount(quantity, food.servingUnit)}, {kcal(calories)} kcal
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
