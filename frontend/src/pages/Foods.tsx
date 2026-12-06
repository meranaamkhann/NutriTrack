import { useRef, useState } from "react";
import { ApiError } from "../lib/api";
import { formatAmount } from "../lib/format";
import { useCreateFood, useDeleteFood, useFoodSearch, useUpdateFood } from "../lib/queries";
import type { Food } from "../lib/types";
import { Badge, Button, EmptyState, ErrorText, Field, Input, PageHeader, Panel, Select } from "../components/ui";
import { ListSkeleton } from "../components/Skeleton";
import { useToast } from "../lib/toast";

const UNITS = ["G", "ML", "PIECE", "CUP", "TBSP", "TSP", "OZ"];

export function Foods() {
  const { push } = useToast();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const deleteFood = useDeleteFood();
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const foodsQuery = useFoodSearch(debouncedQuery);
  const foods = foodsQuery.data ?? [];

  function onQueryChange(value: string) {
    setQuery(value);
    clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => setDebouncedQuery(value), 200);
  }

  return (
    <div>
      <PageHeader title="Foods" subtitle="Your custom foods and the shared food database." />
      <div className="mb-4 flex gap-3">
        <Input placeholder="Search foods…" value={query} onChange={(e) => onQueryChange(e.target.value)} className="flex-1" />
        <Button onClick={() => setShowCreate((s) => !s)} variant="secondary">
          {showCreate ? "Close" : "+ New food"}
        </Button>
      </div>

      {showCreate && (
        <div className="mb-6">
          <FoodForm
            onDone={() => {
              setShowCreate(false);
              push("success", "Food created.");
            }}
            onCancel={() => setShowCreate(false)}
          />
        </div>
      )}

      {foodsQuery.isLoading ? (
        <ListSkeleton rows={5} />
      ) : foods.length === 0 ? (
        <EmptyState title="No foods found" body="Try a different search, or create your own food." />
      ) : (
        <div className="divide-y divide-line rounded-sm border border-line bg-surface">
          {foods.map((food) =>
            editingId === food.id ? (
              <div key={food.id} className="p-4">
                <FoodForm
                  food={food}
                  onDone={() => {
                    setEditingId(null);
                    push("success", "Food updated.");
                  }}
                  onCancel={() => setEditingId(null)}
                />
              </div>
            ) : (
              <div key={food.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">
                    {food.name}
                    {food.brand ? <span className="font-normal text-ink-soft"> {food.brand}</span> : null}
                    {food.ownerId === null && food.verificationStatus === "VERIFIED" ? (
                      <span className="ml-2 align-middle"><Badge tone="good">Verified</Badge></span>
                    ) : null}
                  </p>
                  <p className="text-xs text-ink-soft">
                    {formatAmount(Number(food.servingSize), food.servingUnit)}, protein {Number(food.proteinG)} g, carbs {Number(food.carbG)} g, fat {Number(food.fatG)} g
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="text-sm text-ink">{Number(food.calories)} kcal</span>
                  {/* Only foods you created can be changed; shared ones are read-only. */}
                  {food.ownerId !== null &&
                    (confirmingId === food.id ? (
                      <span className="flex items-center gap-2 text-xs">
                        <button
                          className="font-semibold text-alert hover:underline"
                          disabled={deleteFood.isPending}
                          onClick={() =>
                            deleteFood.mutate(food.id, {
                              onSuccess: () => {
                                setConfirmingId(null);
                                push("success", "Food deleted. Past diary entries are unchanged.");
                              },
                              onError: (err) => {
                                setConfirmingId(null);
                                push("error", err instanceof ApiError ? err.message : "Could not delete that food");
                              }
                            })
                          }
                        >
                          Confirm delete
                        </button>
                        <button className="text-ink-soft hover:underline" onClick={() => setConfirmingId(null)}>
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <span className="flex items-center gap-3 text-xs font-medium">
                        <button className="text-ink hover:underline" aria-label={`Edit ${food.name}`} onClick={() => setEditingId(food.id)}>
                          Edit
                        </button>
                        <button className="text-alert hover:underline" aria-label={`Delete ${food.name}`} onClick={() => setConfirmingId(food.id)}>
                          Delete
                        </button>
                      </span>
                    ))}
                </div>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}

function FoodForm({ food, onDone, onCancel }: { food?: Food; onDone: () => void; onCancel: () => void }) {
  const [form, setForm] = useState({
    name: food?.name ?? "",
    servingSize: food ? String(Number(food.servingSize)) : "100",
    servingUnit: food?.servingUnit ?? "G",
    calories: food ? String(Number(food.calories)) : "",
    proteinG: food ? String(Number(food.proteinG)) : "0",
    carbG: food ? String(Number(food.carbG)) : "0",
    fatG: food ? String(Number(food.fatG)) : "0"
  });
  const [error, setError] = useState("");
  const createFood = useCreateFood();
  const updateFood = useUpdateFood();
  const saving = createFood.isPending || updateFood.isPending;

  function set<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const payload = {
      name: form.name.trim(),
      servingSize: Number(form.servingSize),
      servingUnit: form.servingUnit,
      calories: Number(form.calories),
      proteinG: Number(form.proteinG),
      carbG: Number(form.carbG),
      fatG: Number(form.fatG)
    };
    const callbacks = {
      onSuccess: () => onDone(),
      onError: (err: unknown) => setError(err instanceof ApiError ? err.message : "Could not save food")
    };
    if (food) updateFood.mutate({ id: food.id, ...payload }, callbacks);
    else createFood.mutate(payload, callbacks);
  }

  return (
    <Panel>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <ErrorText>{error}</ErrorText>
        <Field label="Name">
          <Input required maxLength={200} value={form.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <div className="flex gap-4">
          <Field label="Serving size">
            <Input
              type="number"
              step="0.1"
              min="0.1"
              required
              value={form.servingSize}
              onChange={(e) => set("servingSize", e.target.value)}
            />
          </Field>
          <Field label="Unit">
            <Select value={form.servingUnit} onChange={(e) => set("servingUnit", e.target.value)}>
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u.toLowerCase()}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-4 gap-3">
          <Field label="Calories">
            <Input type="number" step="1" min="0" required value={form.calories} onChange={(e) => set("calories", e.target.value)} />
          </Field>
          <Field label="Protein (g)">
            <Input type="number" step="0.1" min="0" value={form.proteinG} onChange={(e) => set("proteinG", e.target.value)} />
          </Field>
          <Field label="Carbs (g)">
            <Input type="number" step="0.1" min="0" value={form.carbG} onChange={(e) => set("carbG", e.target.value)} />
          </Field>
          <Field label="Fat (g)">
            <Input type="number" step="0.1" min="0" value={form.fatG} onChange={(e) => set("fatG", e.target.value)} />
          </Field>
        </div>
        <div className="flex gap-3">
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : food ? "Save changes" : "Create food"}
          </Button>
          {food && (
            <Button type="button" variant="secondary" onClick={onCancel}>
              Cancel
            </Button>
          )}
        </div>
      </form>
    </Panel>
  );
}
