import { useState } from "react";
import { ApiError } from "../lib/api";
import { formatAmount } from "../lib/format";
import { useAccount, useAdminFoods, useVerifyFood } from "../lib/queries";
import { useToast } from "../lib/toast";
import { Badge, Button, EmptyState, Input, PageHeader } from "../components/ui";
import { ListSkeleton } from "../components/Skeleton";

const FILTERS = [
  { id: "UNVERIFIED", label: "To review" },
  { id: "FLAGGED", label: "Flagged" },
  { id: "VERIFIED", label: "Verified" },
  { id: "", label: "All" }
] as const;

const PAGE = 30;

export function AdminFoods() {
  const account = useAccount();
  const isAdmin = account.data?.role === "ADMIN";
  const [status, setStatus] = useState<string>("UNVERIFIED");
  const [q, setQ] = useState("");
  const [offset, setOffset] = useState(0);
  const foods = useAdminFoods(status, q, offset, isAdmin);
  const verify = useVerifyFood();
  const { push } = useToast();

  if (account.isLoading) return <ListSkeleton rows={4} />;
  if (!isAdmin) {
    return <EmptyState title="Admins only" body="This page is for reviewing the shared food database." />;
  }

  const items = foods.data?.items ?? [];
  const act = (id: string, next: "VERIFIED" | "FLAGGED" | "UNVERIFIED", name: string) =>
    verify.mutate(
      { id, status: next },
      {
        onSuccess: () => push("success", `${name}: ${next === "VERIFIED" ? "verified" : next === "FLAGGED" ? "flagged" : "reset to unverified"}.`),
        onError: (err) => push("error", err instanceof ApiError ? err.message : "Could not update that food")
      }
    );

  return (
    <div>
      <PageHeader title="Food review" subtitle="Check shared foods that came from barcode scans and imports." />

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-xl bg-wash p-1" role="group" aria-label="Filter by status">
          {FILTERS.map((f) => (
            <button
              key={f.label}
              type="button"
              aria-pressed={status === f.id}
              onClick={() => {
                setStatus(f.id);
                setOffset(0);
              }}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${status === f.id ? "bg-surface text-ink shadow-sm" : "text-ink-soft hover:text-ink"}`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <Input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOffset(0);
          }}
          placeholder="Search by name or brand"
          aria-label="Search foods"
          className="min-w-52 flex-1"
        />
      </div>

      {foods.isLoading ? (
        <ListSkeleton rows={5} />
      ) : foods.isError ? (
        <EmptyState title="Couldn't load foods" body="Check your connection and try again." />
      ) : items.length === 0 ? (
        <EmptyState title="Nothing here" body="No shared foods match this filter." />
      ) : (
        <>
          <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {items.map((food) => (
              <div key={food.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {food.name}
                    {food.brand ? <span className="font-normal text-ink-soft"> {food.brand}</span> : null}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-soft">
                    Per {formatAmount(Number(food.servingSize), food.servingUnit)}: {Number(food.calories)} kcal, protein {Number(food.proteinG)} g, carbs{" "}
                    {Number(food.carbG)} g, fat {Number(food.fatG)} g
                  </p>
                  <div className="mt-1.5 flex gap-2">
                    <Badge tone={food.verificationStatus === "VERIFIED" ? "good" : food.verificationStatus === "FLAGGED" ? "warn" : "neutral"}>
                      {food.verificationStatus === "VERIFIED" ? "Verified" : food.verificationStatus === "FLAGGED" ? "Flagged" : "Unverified"}
                    </Badge>
                    <Badge>{food.source === "IMPORTED" ? "Imported" : food.source === "SYSTEM" ? "Starter" : food.source}</Badge>
                  </div>
                </div>
                <div className="flex gap-2">
                  {food.verificationStatus !== "VERIFIED" && (
                    <Button variant="secondary" disabled={verify.isPending} onClick={() => act(food.id, "VERIFIED", food.name)} aria-label={`Verify ${food.name}`}>
                      Verify
                    </Button>
                  )}
                  {food.verificationStatus !== "FLAGGED" && (
                    <Button variant="ghost" disabled={verify.isPending} onClick={() => act(food.id, "FLAGGED", food.name)} aria-label={`Flag ${food.name}`}>
                      Flag
                    </Button>
                  )}
                  {food.verificationStatus !== "UNVERIFIED" && (
                    <Button variant="ghost" disabled={verify.isPending} onClick={() => act(food.id, "UNVERIFIED", food.name)} aria-label={`Reset ${food.name}`}>
                      Reset
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-5 flex items-center justify-between text-sm">
            <Button variant="secondary" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>
              Previous
            </Button>
            <span className="text-ink-soft">
              {offset + 1} to {offset + items.length}
            </span>
            <Button variant="secondary" disabled={!foods.data?.hasMore} onClick={() => setOffset(offset + PAGE)}>
              Next
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
