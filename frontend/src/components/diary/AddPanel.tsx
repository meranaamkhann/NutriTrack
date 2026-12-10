import { useRef, useState } from "react";
import { ApiError } from "../../lib/api";
import { loggedAtFor } from "../../lib/dates";
import { formatAmount, kcal, unitLabel } from "../../lib/format";
import { useAddFoodLog, useFoodSearch, useLogRecipe, useRecentFoods, useRecipes } from "../../lib/queries";
import type { Food, MealType, Recipe } from "../../lib/types";
import { BarcodeLookup } from "./BarcodeLookup";
import { QuickCalories } from "./QuickCalories";
import { Icon } from "../icons";
import { NutritionLabel } from "../NutritionLabel";
import { Sheet } from "../Sheet";
import { Button, ErrorText, Field, Input, Select } from "../ui";
import { MEALS, MEAL_LABELS } from "./meals";

type Mode = "foods" | "recipes" | "quick";

export function AddPanel({
  date,
  initialMeal,
  onDone,
  onClose
}: {
  date: string;
  initialMeal: MealType;
  onDone: (message: string) => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<Mode>("foods");
  const seg = (active: boolean) =>
    `rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${active ? "bg-surface text-ink shadow-sm" : "text-ink-soft hover:text-ink"}`;

  return (
    <Sheet title={`Add to ${MEAL_LABELS[initialMeal].toLowerCase()}`} onClose={onClose}>
      <div className="mb-5 inline-flex rounded-xl bg-wash p-1" role="tablist">
        <button role="tab" aria-selected={mode === "foods"} className={seg(mode === "foods")} onClick={() => setMode("foods")}>
          Foods
        </button>
        <button role="tab" aria-selected={mode === "recipes"} className={seg(mode === "recipes")} onClick={() => setMode("recipes")}>
          Recipes
        </button>
        <button role="tab" aria-selected={mode === "quick"} className={seg(mode === "quick")} onClick={() => setMode("quick")}>
          Quick calories
        </button>
      </div>
      {mode === "foods" ? (
        <FoodAdder date={date} initialMeal={initialMeal} onDone={onDone} />
      ) : mode === "recipes" ? (
        <RecipeAdder date={date} initialMeal={initialMeal} onDone={onDone} />
      ) : (
        <QuickCalories date={date} initialMeal={initialMeal} onDone={onDone} />
      )}
    </Sheet>
  );
}

function FoodAdder({ date, initialMeal, onDone }: { date: string; initialMeal: MealType; onDone: (m: string) => void }) {
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [selected, setSelected] = useState<Food | null>(null);
  const [quantity, setQuantity] = useState("");
  const [meal, setMeal] = useState<MealType>(initialMeal);
  const [error, setError] = useState("");
  // One key per add. A double-click or a retried request carries the same
  // key, so the server collapses it into a single entry.
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const search = useFoodSearch(debounced);
  const recent = useRecentFoods();
  const addLog = useAddFoodLog();

  function onQuery(value: string) {
    setQuery(value);
    setSelected(null);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDebounced(value), 200);
  }

  function choose(food: Food) {
    setSelected(food);
    setQuantity(String(Number(food.servingSize)));
  }

  const showingRecent = !debounced && (recent.data?.length ?? 0) > 0;
  const results = debounced ? search.data ?? [] : showingRecent ? recent.data ?? [] : search.data ?? [];
  const qty = Number(quantity);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !(qty > 0)) return;
    setError("");
    addLog.mutate(
      { foodId: selected.id, quantity: qty, meal, loggedAt: loggedAtFor(date), loggedDate: date, idempotencyKey },
      {
        onSuccess: () => {
          setIdempotencyKey(crypto.randomUUID());
          onDone(`Added ${selected.name} to ${MEAL_LABELS[meal].toLowerCase()}.`);
        },
        onError: (err) => setError(err instanceof ApiError ? err.message : "Could not add that food")
      }
    );
  }

  if (selected) {
    const base = Number(selected.servingSize);
    const ratio = qty > 0 && base > 0 ? qty / base : 0;
    const totals = {
      calories: Number(selected.calories) * ratio,
      proteinG: Number(selected.proteinG) * ratio,
      carbG: Number(selected.carbG) * ratio,
      fatG: Number(selected.fatG) * ratio
    };
    const step = base >= 25 ? 5 : 0.5;
    const setQty = (n: number) => setQuantity(String(Math.max(step, Math.round(n * 100) / 100)));

    return (
      <form onSubmit={submit} className="flex flex-col gap-5">
        <button type="button" onClick={() => setSelected(null)} className="-ml-1 flex items-center gap-1 self-start rounded-lg px-1 py-0.5 text-sm font-medium text-pine hover:bg-mark">
          <Icon name="chevron-left" size={16} />
          Back to results
        </button>
        <div>
          <h3 className="font-display text-3xl leading-tight">{selected.name}</h3>
          <p className="mt-1 text-sm text-ink-soft">
            {selected.brand ? `${selected.brand}. ` : ""}Serving: {formatAmount(base, selected.servingUnit)}
          </p>
        </div>
        <ErrorText>{error}</ErrorText>
        {selected.source === "IMPORTED" && selected.verificationStatus !== "VERIFIED" && (
          <p className="rounded-xl bg-notice px-3.5 py-2.5 text-sm text-notice-ink">
            This came from a community-edited product database and hasn&rsquo;t been checked. Compare it with the label if it matters.
          </p>
        )}
        <NutritionLabel
          totals={totals}
          fiberG={selected.fiberG != null ? Number(selected.fiberG) * ratio : null}
          caption={qty > 0 ? `For ${formatAmount(qty, selected.servingUnit)}` : "Enter an amount"}
        />

        <div>
          <p className="mb-2 text-sm font-medium">Amount ({unitLabel(selected.servingUnit)})</p>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center overflow-hidden rounded-xl border border-line">
              <button type="button" aria-label="Decrease amount" onClick={() => setQty(qty - step)} className="flex h-11 w-11 items-center justify-center text-ink-soft hover:bg-wash hover:text-ink">
                <Icon name="minus" size={16} />
              </button>
              <input
                type="number"
                min="0.1"
                step="0.1"
                required
                aria-label={`Amount in ${unitLabel(selected.servingUnit)}`}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="h-11 w-24 border-x border-line bg-surface text-center text-base font-semibold outline-none focus:bg-mark-tint"
              />
              <button type="button" aria-label="Increase amount" onClick={() => setQty(qty + step)} className="flex h-11 w-11 items-center justify-center text-ink-soft hover:bg-wash hover:text-ink">
                <Icon name="plus" size={16} />
              </button>
            </div>
            <div className="flex gap-2">
              {[0.5, 1, 2].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setQty(base * f)}
                  className="rounded-full border border-line px-3 py-1.5 text-sm text-ink-soft transition-colors hover:bg-wash hover:text-ink"
                >
                  {f === 0.5 ? "½ serving" : f === 1 ? "1 serving" : `${f} servings`}
                </button>
              ))}
            </div>
          </div>
        </div>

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

        <Button type="submit" disabled={!(qty > 0) || addLog.isPending} className="w-full">
          {addLog.isPending ? "Adding…" : "Add to diary"}
        </Button>
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <BarcodeLookup onFound={choose} />
      <div className="relative">
        <Icon name="search" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft" />
        <Input value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Search foods" aria-label="Search foods" autoFocus className="w-full pl-10" />
      </div>
      <div>
        <p className="mb-2 text-sm font-medium text-ink-soft">{debounced ? "Results" : showingRecent ? "Recent" : "Your foods"}</p>
        {results.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-sm text-ink-soft">
            {debounced ? "No match. Create it on the Foods page first." : "No foods yet. Create one on the Foods page."}
          </p>
        ) : (
          <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
            {results.map((food) => (
              <button
                type="button"
                key={food.id}
                onClick={() => choose(food)}
                className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-wash"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-ink">{food.name}</span>
                  <span className="block truncate text-xs text-ink-soft">
                    {food.brand ? `${food.brand}, ` : ""}
                    {formatAmount(Number(food.servingSize), food.servingUnit)}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-semibold text-ink">{kcal(Number(food.calories))} kcal</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function RecipeAdder({ date, initialMeal, onDone }: { date: string; initialMeal: MealType; onDone: (m: string) => void }) {
  const recipes = useRecipes();
  const [meal, setMeal] = useState<MealType>(initialMeal);

  if (recipes.isLoading) return <p className="text-sm text-ink-soft">Loading recipes…</p>;
  if (!recipes.data?.length) {
    return <p className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-sm text-ink-soft">No recipes yet. Build one on the Recipes page.</p>;
  }
  return (
    <div className="flex flex-col gap-4">
      <Field label="Meal">
        <Select value={meal} onChange={(e) => setMeal(e.target.value as MealType)} className="w-48">
          {MEALS.map((m) => (
            <option key={m} value={m}>
              {MEAL_LABELS[m]}
            </option>
          ))}
        </Select>
      </Field>
      <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
        {recipes.data.map((recipe) => (
          <RecipeRow key={recipe.id} recipe={recipe} date={date} meal={meal} onDone={onDone} />
        ))}
      </div>
    </div>
  );
}

function RecipeRow({ recipe, date, meal, onDone }: { recipe: Recipe; date: string; meal: MealType; onDone: (m: string) => void }) {
  const [servings, setServings] = useState("1");
  const [error, setError] = useState("");
  const log = useLogRecipe(recipe.id);

  function add() {
    const value = Number(servings);
    if (!(value > 0)) return;
    setError("");
    log.mutate(
      { servingsConsumed: value, meal, loggedAt: loggedAtFor(date), loggedDate: date },
      {
        onSuccess: () => onDone(`Added ${recipe.name} to ${MEAL_LABELS[meal].toLowerCase()}.`),
        onError: (err) => setError(err instanceof ApiError ? err.message : "Could not add that recipe")
      }
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3 px-3 py-2.5">
      <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{recipe.name}</span>
      {error && <span className="text-xs text-alert">{error}</span>}
      <Input type="number" min="0.1" step="0.1" value={servings} onChange={(e) => setServings(e.target.value)} className="w-20" aria-label={`Servings of ${recipe.name}`} />
      <span className="text-xs text-ink-soft">servings</span>
      <Button type="button" onClick={add} disabled={log.isPending} className="px-3 py-1.5">
        {log.isPending ? "Adding…" : "Add"}
      </Button>
    </div>
  );
}
