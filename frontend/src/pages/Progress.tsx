import { useState } from "react";
import { addDays, formatShortDate, fromDateString, todayString } from "../lib/dates";
import { kcal } from "../lib/format";
import { useProgress } from "../lib/queries";
import { EmptyState, ErrorText, Field, Input, PageHeader, Panel } from "../components/ui";
import { PanelSkeleton } from "../components/Skeleton";
import { StatTile } from "../components/StatTile";

const RANGES = [
  { label: "7 days", days: 7 },
  { label: "30 days", days: 30 },
  { label: "90 days", days: 90 }
];

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export function Progress() {
  const [from, setFrom] = useState(addDays(todayString(), -29));
  const [to, setTo] = useState(todayString());
  // Don't send a range the server will refuse; say what's wrong instead.
  const spanDays = from && to ? Math.round((fromDateString(to).getTime() - fromDateString(from).getTime()) / 86_400_000) : -1;
  const rangeError = !from || !to ? "Choose a start and end date." : spanDays < 0 ? "The start date must be before the end date." : spanDays > 366 ? "Choose a range of one year or less." : "";
  const progressQuery = useProgress(from, to, !rangeError);
  const data = rangeError ? undefined : progressQuery.data;
  const loading = !rangeError && progressQuery.isLoading;

  const days = data?.days ?? [];
  const maxCalories = Math.max(1, ...days.map((d) => d.totals.calories), ...days.map((d) => d.calorieTarget ?? 0));
  // Round the axis up to a tidy number so the labels read cleanly.
  const axisMax = Math.ceil(maxCalories / 500) * 500;
  const labelEvery = Math.ceil(days.length / 12);
  const compact = days.length > 10;

  const avgCalories = avg(days.map((d) => d.totals.calories));
  const targets = days.map((d) => d.calorieTarget).filter((t): t is number => t !== null);
  const avgTarget = targets.length ? avg(targets) : null;

  return (
    <div>
      <PageHeader title="Progress" subtitle="How your eating has looked over time." />

      <div className="mb-8 flex flex-wrap items-end gap-x-6 gap-y-4">
        <div className="inline-flex rounded-xl bg-wash p-1" role="group" aria-label="Time range">
          {RANGES.map((r) => {
            const active = to === todayString() && from === addDays(todayString(), -(r.days - 1));
            return (
              <button
                key={r.days}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setTo(todayString());
                  setFrom(addDays(todayString(), -(r.days - 1)));
                }}
                className={`rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${active ? "bg-surface text-ink shadow-sm" : "text-ink-soft hover:text-ink"}`}
              >
                {r.label}
              </button>
            );
          })}
        </div>
        <div className="flex gap-3">
          <Field label="From">
            <Input type="date" max={todayString()} value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="To">
            <Input type="date" max={todayString()} value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
        </div>
      </div>

      <ErrorText>{rangeError}</ErrorText>

      {rangeError ? null : progressQuery.isError ? (
        <EmptyState title="Couldn't load progress" body="Check your connection and try changing the dates to retry." />
      ) : loading ? (
        <PanelSkeleton />
      ) : !data || days.length === 0 ? (
        <EmptyState title="No data in this range" body="Log some food in this date range to see progress here." />
      ) : (
        <>
          <div className="mb-8 grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-4">
            <StatTile
              label="Average per day"
              value={kcal(avgCalories)}
              hint={avgTarget ? `kcal, target ${kcal(avgTarget)}` : "kcal on days you logged"}
            />
            <StatTile label="Days logged" value={days.length} hint={`of ${spanDays + 1} days`} />
            <StatTile label="Protein" value={`${Math.round(avg(days.map((d) => d.totals.proteinG)))} g`} hint="average per day" />
            <StatTile label="Carbs and fat" value={`${Math.round(avg(days.map((d) => d.totals.carbG)))} / ${Math.round(avg(days.map((d) => d.totals.fatG)))} g`} hint="average per day" />
          </div>

          <Panel>
            <div className="flex gap-3">
              <div className="relative h-56 w-10 shrink-0 text-right text-[11px] text-ink-soft" aria-hidden="true">
                {[1, 0.5, 0].map((f) => (
                  <span key={f} className="absolute right-0 -translate-y-1/2" style={{ top: `${(1 - f) * 100}%` }}>
                    {kcal(axisMax * f)}
                  </span>
                ))}
              </div>
              <div className="min-w-0 flex-1">
                <div className="relative h-56">
                  {[0, 0.5, 1].map((f) => (
                    <div key={f} className="absolute inset-x-0 border-t border-line" style={{ top: `${f * 100}%` }} />
                  ))}
                  <div className="absolute inset-0 flex gap-1 sm:gap-1.5">
                    {days.map((day) => {
                      const heightPct = (day.totals.calories / axisMax) * 100;
                      const over = day.calorieTarget !== null && day.totals.calories > day.calorieTarget;
                      const targetPct = day.calorieTarget ? (day.calorieTarget / axisMax) * 100 : null;
                      return (
                        <div key={day.date} className="relative min-w-0 flex-1">
                          {targetPct !== null && (
                            <div className="absolute inset-x-0 border-t border-dashed border-ochre" style={{ bottom: `${targetPct}%` }} />
                          )}
                          <div
                            className={`absolute bottom-0 left-1/2 w-full max-w-9 -translate-x-1/2 rounded-t-md ${over ? "bg-alert" : "bg-pine"}`}
                            style={{ height: `${heightPct}%`, minHeight: day.totals.calories > 0 ? "3px" : "0" }}
                            title={`${formatShortDate(day.date)}: ${Math.round(day.totals.calories)} kcal`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="mt-2 flex gap-1 sm:gap-1.5" aria-hidden="true">
                  {days.map((day, i) => (
                    <span key={day.date} className="min-w-0 flex-1 text-center text-[10px] text-ink-soft">
                      {i % labelEvery === 0
                        ? compact
                          ? fromDateString(day.date).getDate()
                          : fromDateString(day.date).toLocaleDateString(undefined, { weekday: "short" })
                        : ""}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <p className="mt-5 text-xs text-ink-soft">
              Bars are calories per day. The dashed line is that day&rsquo;s target, and a bar turns red when it went over.
            </p>
          </Panel>
        </>
      )}
    </div>
  );
}
