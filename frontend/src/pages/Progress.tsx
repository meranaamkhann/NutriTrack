import { useState } from "react";
import { addDays, formatShortDate, fromDateString, todayString } from "../lib/dates";
import { useProgress } from "../lib/queries";
import { EmptyState, ErrorText, Field, Input, PageHeader, Panel } from "../components/ui";
import { PanelSkeleton } from "../components/Skeleton";

function daysAgo(n: number) {
  return addDays(todayString(), -n);
}

export function Progress() {
  const [from, setFrom] = useState(daysAgo(13));
  const [to, setTo] = useState(daysAgo(0));
  // Don't send a range the server will refuse; say what's wrong instead.
  const spanDays = from && to ? Math.round((fromDateString(to).getTime() - fromDateString(from).getTime()) / 86_400_000) : -1;
  const rangeError = !from || !to ? "Choose a start and end date." : spanDays < 0 ? "The start date must be before the end date." : spanDays > 366 ? "Choose a range of one year or less." : "";
  const progressQuery = useProgress(from, to, !rangeError);
  const data = rangeError ? undefined : progressQuery.data;
  const loading = !rangeError && progressQuery.isLoading;

  const maxCalories = data ? Math.max(1, ...data.days.map((d) => d.totals.calories), ...data.days.map((d) => d.calorieTarget ?? 0)) : 1;

  return (
    <div>
      <PageHeader title="Progress" subtitle="Calories over time against your target." />

      <div className="mb-6 flex flex-wrap gap-4">
        <Field label="From">
          <Input type="date" max={todayString()} value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label="To">
          <Input type="date" max={todayString()} value={to} onChange={(e) => setTo(e.target.value)} />
        </Field>
      </div>

      <ErrorText>{rangeError}</ErrorText>

      {rangeError ? null : progressQuery.isError ? (
        <EmptyState title="Couldn't load progress" body="Check your connection and try changing the dates to retry." />
      ) : loading ? (
        <PanelSkeleton />
      ) : !data || data.days.length === 0 ? (
        <EmptyState title="No data in this range" body="Log some food in this date range to see progress here." />
      ) : (
        <Panel>
          <div className="flex h-48 items-end gap-2">
            {data.days.map((day) => {
              const heightPct = (day.totals.calories / maxCalories) * 100;
              const over = day.calorieTarget !== null && day.totals.calories > day.calorieTarget;
              const targetPct = day.calorieTarget ? (day.calorieTarget / maxCalories) * 100 : null;
              return (
                <div key={day.date} className="relative flex flex-1 flex-col items-center justify-end">
                  {targetPct !== null && (
                    <div
                      className="absolute w-full border-t-2 border-dashed border-ink-soft/40"
                      style={{ bottom: `${targetPct}%` }}
                    />
                  )}
                  <div
                    className={`w-full rounded-t-sm ${over ? "bg-alert" : "bg-mark"}`}
                    style={{ height: `${heightPct}%`, minHeight: day.totals.calories > 0 ? "4px" : "0" }}
                    title={`${formatShortDate(day.date)}: ${Math.round(day.totals.calories)} kcal`}
                  />
                  <span className="mt-2 text-[10px] text-ink-soft">
                    {fromDateString(day.date).getDate()}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-4 text-xs text-ink-soft">Dashed line marks that day's calorie target, where one was set.</p>
        </Panel>
      )}
    </div>
  );
}
