import { useSetWater, useWater } from "../lib/queries";
import { Icon } from "./icons";

// A common starting point, not medical advice: needs vary with body, climate
// and activity, so it is a reference line rather than a target to hit.
const REFERENCE_ML = 2000;
const STEP = 250;

function format(ml: number) {
  return ml >= 1000 ? `${(ml / 1000).toFixed(2).replace(/0$/, "").replace(/\.$/, "")} L` : `${ml} ml`;
}

export function WaterCard({ date }: { date: string }) {
  const water = useWater(date);
  const setWater = useSetWater(date);
  const ml = water.data?.ml ?? 0;
  const pct = Math.min((ml / REFERENCE_ML) * 100, 100);
  const change = (next: number) => setWater.mutate(Math.max(0, Math.min(next, 20000)));
  const btn =
    "flex h-10 items-center justify-center rounded-xl border border-line px-3.5 text-sm font-medium text-ink transition-colors hover:bg-wash disabled:opacity-40";

  return (
    <section className="mt-4 rounded-2xl border border-line bg-surface p-5" aria-label="Water">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-base font-semibold">Water</h3>
          <p className="mt-0.5 text-sm text-ink-soft">
            <span className="font-medium text-ink">{format(ml)}</span> today, reference {format(REFERENCE_ML)}
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className={btn} disabled={ml === 0 || setWater.isPending} onClick={() => change(ml - STEP)} aria-label={`Remove ${STEP} ml of water`}>
            <Icon name="minus" size={16} />
          </button>
          <button type="button" className={btn} onClick={() => change(ml + STEP)} aria-label={`Add ${STEP} ml of water`}>
            +{STEP} ml
          </button>
          <button type="button" className={btn} onClick={() => change(ml + 500)} aria-label="Add 500 ml of water">
            +500 ml
          </button>
        </div>
      </div>
      <div className="track mt-4" role="progressbar" aria-label="Water today" aria-valuemin={0} aria-valuemax={REFERENCE_ML} aria-valuenow={ml}>
        <div style={{ width: `${pct}%`, background: "var(--color-slate)" }} />
      </div>
    </section>
  );
}
