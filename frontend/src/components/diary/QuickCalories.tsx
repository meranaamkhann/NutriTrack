import { useState } from "react";
import { ApiError } from "../../lib/api";
import { loggedAtFor } from "../../lib/dates";
import { useQuickCalories } from "../../lib/queries";
import type { MealType } from "../../lib/types";
import { Button, ErrorText, Field, Input } from "../ui";
import { MEALS, MEAL_LABELS } from "./meals";

// For the times you know the number but not the food: a restaurant meal, a
// label you read, a friend's estimate. Saved like any other entry.
export function QuickCalories({ date, initialMeal, onDone }: { date: string; initialMeal: MealType; onDone: (message: string) => void }) {
  const [calories, setCalories] = useState("");
  const [name, setName] = useState("");
  const [showMacros, setShowMacros] = useState(false);
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [meal, setMeal] = useState<MealType>(initialMeal === "CUSTOM" ? "SNACK" : initialMeal);
  const [error, setError] = useState("");
  const quick = useQuickCalories();

  const kcal = Number(calories);
  const optional = (v: string) => (v.trim() === "" ? undefined : Number(v));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!(kcal > 0) || kcal > 5000) {
      setError("Enter calories between 1 and 5,000.");
      return;
    }
    quick.mutate(
      {
        name: name.trim() || undefined,
        calories: kcal,
        proteinG: optional(protein),
        carbG: optional(carbs),
        fatG: optional(fat),
        meal,
        loggedAt: loggedAtFor(date),
        loggedDate: date
      },
      {
        onSuccess: () => onDone(`Added ${Math.round(kcal).toLocaleString()} kcal to ${MEAL_LABELS[meal].toLowerCase()}`),
        onError: (err) => setError(err instanceof ApiError ? err.message : "Could not add that")
      }
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <p className="text-sm text-ink-soft">Know the calories but not the food? Enter the number and it counts like any other entry.</p>
      <ErrorText>{error}</ErrorText>
      <Field label="Calories">
        <Input type="number" inputMode="numeric" min="1" max="5000" step="1" autoFocus required value={calories} onChange={(e) => setCalories(e.target.value)} placeholder="e.g. 650" />
      </Field>
      <Field label="What was it? (optional)">
        <Input maxLength={100} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Office lunch" />
      </Field>

      {showMacros ? (
        <div className="grid grid-cols-3 gap-3">
          <Field label="Protein (g)">
            <Input type="number" inputMode="decimal" min="0" max="500" step="0.1" value={protein} onChange={(e) => setProtein(e.target.value)} />
          </Field>
          <Field label="Carbs (g)">
            <Input type="number" inputMode="decimal" min="0" max="1000" step="0.1" value={carbs} onChange={(e) => setCarbs(e.target.value)} />
          </Field>
          <Field label="Fat (g)">
            <Input type="number" inputMode="decimal" min="0" max="500" step="0.1" value={fat} onChange={(e) => setFat(e.target.value)} />
          </Field>
        </div>
      ) : (
        <button type="button" onClick={() => setShowMacros(true)} className="self-start text-sm font-medium text-pine underline underline-offset-4">
          Add protein, carbs and fat
        </button>
      )}

      <div>
        <p className="mb-2 text-sm font-medium">Meal</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Meal">
          {MEALS.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={meal === m}
              onClick={() => setMeal(m)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${meal === m ? "bg-pine text-on-pine" : "border border-line text-ink-soft hover:bg-wash hover:text-ink"}`}
            >
              {MEAL_LABELS[m]}
            </button>
          ))}
        </div>
      </div>

      <Button type="submit" disabled={quick.isPending || !(kcal > 0)} className="w-full">
        {quick.isPending ? "Adding…" : "Add calories"}
      </Button>
    </form>
  );
}
