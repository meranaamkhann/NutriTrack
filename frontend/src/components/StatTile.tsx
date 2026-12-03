import type { ReactNode } from "react";

// One number with a label. Used in rows of three or four, not wrapped in cards.
export function StatTile({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-sm text-ink-soft">{label}</p>
      <p className="mt-1 font-display text-4xl leading-none">{value}</p>
      {hint && <p className="mt-1.5 text-xs text-ink-soft">{hint}</p>}
    </div>
  );
}
