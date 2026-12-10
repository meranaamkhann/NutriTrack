import type { Insight } from "../lib/habits";

export function InsightCard({ insight }: { insight: Insight }) {
  return (
    <aside className="mt-4 flex gap-4 rounded-2xl border border-line bg-surface px-5 py-4" aria-label="Today's note">
      <span aria-hidden="true" className={`mt-0.5 h-10 w-1 shrink-0 rounded-full ${insight.id === "over" ? "bg-ochre" : "bg-pine"}`} />
      <div>
        <p className="text-sm font-semibold">{insight.title}</p>
        <p className="mt-0.5 text-sm text-ink-soft">{insight.body}</p>
      </div>
    </aside>
  );
}
