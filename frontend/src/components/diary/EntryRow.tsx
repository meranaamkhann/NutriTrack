import { useState } from "react";
import { ApiError } from "../../lib/api";
import { formatAmount, kcal, unitLabel } from "../../lib/format";
import { useUpdateEntry } from "../../lib/queries";
import { useToast } from "../../lib/toast";
import type { DiaryEntry } from "../../lib/types";
import { FoodTile } from "../FoodTile";
import { Badge, Input } from "../ui";

export function EntryRow({ entry, onRemove }: { entry: DiaryEntry; onRemove: () => void }) {
  const { push } = useToast();
  const update = useUpdateEntry();
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState(String(entry.amount));

  function save() {
    const value = Number(amount);
    if (!value || value <= 0) return;
    update.mutate(
      { entry, amount: value },
      {
        onSuccess: () => setEditing(false),
        onError: (err) => push("error", err instanceof ApiError ? err.message : "Could not update that entry")
      }
    );
  }

  if (editing) {
    return (
      <div className="flex flex-wrap items-center gap-3 px-5 py-3.5">
        <p className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{entry.name}</p>
        <Input
          type="number"
          step="0.1"
          min="0.1"
          autoFocus
          aria-label={`Amount in ${unitLabel(entry.unit)}`}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && save()}
          className="w-24"
        />
        <span className="text-xs text-ink-soft">{unitLabel(entry.unit)}</span>
        <button onClick={save} disabled={update.isPending} className="text-xs font-medium text-ink underline underline-offset-2 hover:bg-wash">
          {update.isPending ? "Saving…" : "Save"}
        </button>
        <button
          onClick={() => {
            setEditing(false);
            setAmount(String(entry.amount));
          }}
          className="text-xs font-medium text-ink-soft underline underline-offset-2 hover:bg-wash"
        >
          Cancel
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-3 px-5 py-3.5">
      <FoodTile name={entry.name} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-ink">
          <span>{entry.name}</span>
          {entry.kind === "RECIPE" && <Badge>Recipe</Badge>}
          {entry.source === "AI_ESTIMATED" && <Badge tone="warn">AI estimate</Badge>}
          {entry.source === "QUICK" && <Badge>Calories only</Badge>}
        </p>
        <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-ink-soft">
          {entry.source !== "QUICK" && <span>{formatAmount(entry.amount, entry.unit)}</span>}
          <span>Protein {Math.round(entry.proteinG)} g</span>
          <span>Carbs {Math.round(entry.carbG)} g</span>
          <span>Fat {Math.round(entry.fatG)} g</span>
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-3">
        <span className="text-sm font-semibold text-ink">{kcal(entry.calories)} kcal</span>
        {entry.source !== "QUICK" && (
          <button onClick={() => setEditing(true)} className="text-xs font-medium text-ink underline underline-offset-2 hover:bg-wash">
            Edit
          </button>
        )}
        <button onClick={onRemove} className="text-xs font-medium text-alert underline underline-offset-2 hover:bg-wash">
          Remove
        </button>
      </div>
    </div>
  );
}
