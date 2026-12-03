import { addDays, formatLongDate, fromDateString, todayString } from "../lib/dates";
import { useProgress } from "../lib/queries";

// Monday-first week containing `date`.
function weekOf(date: string): string[] {
  const dow = (fromDateString(date).getDay() + 6) % 7;
  const start = addDays(date, -dow);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

function MiniRing({ ratio, over, selected, children }: { ratio: number; over: boolean; selected: boolean; children: React.ReactNode }) {
  const size = 44;
  const stroke = 3;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute -rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={selected ? "var(--color-on-pine)" : "var(--color-line)"} strokeOpacity={selected ? 0.3 : 1} strokeWidth={stroke} />
        {ratio > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={selected ? "var(--color-on-pine)" : over ? "var(--color-alert)" : "var(--color-pine)"}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - Math.min(ratio, 1))}
          />
        )}
      </svg>
      <span className="relative text-sm font-semibold">{children}</span>
    </span>
  );
}

// The week at a glance: each day shows how much of its target was eaten.
export function WeekStrip({ date, onChange }: { date: string; onChange: (date: string) => void }) {
  const today = todayString();
  const days = weekOf(date);
  const progress = useProgress(days[0], days[6]);
  const byDate = new Map((progress.data?.days ?? []).map((d) => [d.date, d]));

  return (
    <div className="mb-8 grid grid-cols-7 gap-1.5 sm:gap-2" role="group" aria-label="Choose a day this week">
      {days.map((day) => {
        const info = byDate.get(day);
        const ratio = info?.calorieTarget ? info.totals.calories / info.calorieTarget : info && info.totals.calories > 0 ? 1 : 0;
        const over = !!info?.calorieTarget && info.totals.calories > info.calorieTarget;
        const selected = day === date;
        const future = day > today;
        return (
          <button
            key={day}
            type="button"
            disabled={future}
            onClick={() => onChange(day)}
            aria-label={formatLongDate(day)}
            aria-pressed={selected}
            className={`flex flex-col items-center gap-1 rounded-2xl py-2.5 transition-colors disabled:opacity-35 ${
              selected ? "bg-pine text-on-pine" : "text-ink hover:bg-wash"
            }`}
          >
            <span className={`text-xs ${selected ? "text-on-pine/80" : "text-ink-soft"}`}>
              {fromDateString(day).toLocaleDateString(undefined, { weekday: "short" })}
            </span>
            <MiniRing ratio={ratio} over={over} selected={selected}>
              {fromDateString(day).getDate()}
            </MiniRing>
            <span className={`h-1 w-1 rounded-full ${day === today ? (selected ? "bg-on-pine" : "bg-pine") : "bg-transparent"}`} />
          </button>
        );
      })}
    </div>
  );
}
