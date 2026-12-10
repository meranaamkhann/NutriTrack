import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "./icons";

const KEY = "nt_getting_started_v1";

interface Saved {
  done: string[];
  hidden: boolean;
}

function read(): Saved {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (parsed && Array.isArray(parsed.done)) return { done: parsed.done, hidden: !!parsed.hidden };
  } catch {
    /* unreadable: start fresh */
  }
  return { done: [], hidden: false };
}

interface Step {
  id: string;
  label: string;
  hint: string;
  done: boolean;
  to?: string;
  onClick?: () => void;
}

// A short list for a person's first days. A step stays ticked once it has been
// done (so it doesn't un-tick tomorrow), and the whole card disappears by
// itself when everything is finished, or when you hide it.
export function GettingStarted({
  hasTarget,
  hasLogged,
  hasWater,
  hasSecondDay,
  daysLogged,
  onLogFood
}: {
  hasTarget: boolean;
  hasLogged: boolean;
  hasWater: boolean;
  hasSecondDay: boolean;
  // How many days they have logged in total. After a few, they are past the beginning.
  daysLogged: number;
  onLogFood: () => void;
}) {
  const [saved, setSaved] = useState<Saved>(read);

  const steps: Step[] = [
    { id: "target", label: "Set your daily target", hint: "Built from your body and your goal", done: hasTarget, to: "/setup" },
    { id: "meal", label: "Log your first meal", hint: "Tap a suggestion below, or search", done: hasLogged, onClick: onLogFood },
    { id: "water", label: "Track some water", hint: "The card just below the summary", done: hasWater },
    { id: "second-day", label: "Log on a second day", hint: "That's when Progress starts to mean something", done: hasSecondDay }
  ];

  const doneIds = new Set([...saved.done, ...steps.filter((s) => s.done).map((s) => s.id)]);

  useEffect(() => {
    const now = steps.filter((s) => s.done).map((s) => s.id);
    if (now.some((id) => !saved.done.includes(id))) {
      const next = { ...saved, done: [...new Set([...saved.done, ...now])] };
      setSaved(next);
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* storage unavailable: the ticks just last for this visit */
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasTarget, hasLogged, hasWater, hasSecondDay]);

  if (saved.hidden || daysLogged >= 3 || steps.every((s) => doneIds.has(s.id))) return null;

  const remaining = steps.filter((s) => !doneIds.has(s.id));
  const hide = () => {
    const next = { ...saved, hidden: true };
    setSaved(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  return (
    <section className="mb-6 rounded-2xl border border-line bg-surface p-5" aria-label="Getting started">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold">Getting started</h2>
          <p className="mt-0.5 text-sm text-ink-soft">
            {steps.length - remaining.length} of {steps.length} done
          </p>
        </div>
        <button type="button" onClick={hide} className="text-sm text-ink-soft underline underline-offset-4 hover:text-ink">
          Hide
        </button>
      </div>
      <ul className="mt-4 flex flex-col gap-1">
        {steps.map((s) => {
          const done = doneIds.has(s.id);
          const inner = (
            <>
              <span
                aria-hidden="true"
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${done ? "border-pine bg-pine text-on-pine" : "border-line"}`}
              >
                {done && <Icon name="check" size={14} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block text-sm font-medium ${done ? "text-ink-soft line-through" : "text-ink"}`}>{s.label}</span>
                {!done && <span className="block text-xs text-ink-soft">{s.hint}</span>}
              </span>
            </>
          );
          const row = "flex items-center gap-3 rounded-xl px-2 py-2 text-left";
          if (done) return <li key={s.id}><div className={row}>{inner}</div></li>;
          if (s.to) return <li key={s.id}><Link to={s.to} className={`${row} hover:bg-wash`}>{inner}</Link></li>;
          if (s.onClick) return <li key={s.id}><button type="button" onClick={s.onClick} className={`${row} w-full hover:bg-wash`}>{inner}</button></li>;
          return <li key={s.id}><div className={row}>{inner}</div></li>;
        })}
      </ul>
    </section>
  );
}
