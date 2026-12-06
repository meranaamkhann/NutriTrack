import { useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../lib/api";
import { addDays, formatLongDate, greeting, todayString } from "../lib/dates";
import { qk, useCopyDay, useDeleteEntry, useDiary, useProfile } from "../lib/queries";
import { useToast } from "../lib/toast";
import type { Diary, DiaryEntry, MealType } from "../lib/types";
import { Button, ErrorText } from "../components/ui";
import { DateNav } from "../components/DateNav";
import { WeekStrip } from "../components/WeekStrip";
import { WaterCard } from "../components/WaterCard";
import { SummaryHero } from "../components/SummaryHero";
import { Skeleton } from "../components/Skeleton";
import { AddPanel } from "../components/diary/AddPanel";
import { MealSection } from "../components/diary/MealSection";
import { MEALS, defaultMealForNow } from "../components/diary/meals";

export function Dashboard() {
  const { push } = useToast();
  const copyDay = useCopyDay();
  const qc = useQueryClient();
  const [date, setDate] = useState(todayString());
  const [adding, setAdding] = useState<{ meal: MealType; n: number } | null>(null);

  const diaryQuery = useDiary(date);
  const profile = useProfile();
  const deleteEntry = useDeleteEntry();

  const entries = diaryQuery.data?.entries ?? [];
  const goal = diaryQuery.data?.goal ?? null;
  const totals = entries.reduce(
    (acc, e) => ({
      calories: acc.calories + e.calories,
      proteinG: acc.proteinG + e.proteinG,
      carbG: acc.carbG + e.carbG,
      fatG: acc.fatG + e.fatG
    }),
    { calories: 0, proteinG: 0, carbG: 0, fatG: 0 }
  );

  function openAdd(meal: MealType) {
    setAdding((current) => ({ meal, n: (current?.n ?? 0) + 1 }));
  }

  function removeEntry(entry: DiaryEntry) {
    const key = qk.diary(date);
    const previous = qc.getQueryData<Diary>(key);
    // Remove it from the screen straight away; put it back if the server says no.
    qc.setQueryData<Diary>(key, (old) =>
      old ? { ...old, entries: old.entries.filter((e) => !(e.id === entry.id && e.kind === entry.kind)) } : old
    );
    deleteEntry.mutate(entry, {
      onError: (err) => {
        qc.setQueryData(key, previous);
        push("error", err instanceof ApiError ? err.message : "Could not remove that entry");
      }
    });
  }

  const name = profile.data?.displayName?.trim();
  const isToday = date === todayString();

  function copyPreviousDay() {
    const fromDate = addDays(date, -1);
    copyDay.mutate(
      { fromDate, toDate: date },
      {
        onSuccess: (res) =>
          push(
            res.copied > 0 ? "success" : "info",
            res.copied > 0
              ? `Copied ${res.copied} ${res.copied === 1 ? "entry" : "entries"} from ${date === todayString() ? "yesterday" : "the day before"}.`
              : res.available > 0
                ? "That day's entries are already here."
                : `Nothing was logged on ${formatLongDate(fromDate)}.`
          ),
        onError: (err) => push("error", err instanceof ApiError ? err.message : "Could not copy that day")
      }
    );
  }

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1 className="font-display text-4xl leading-tight text-ink md:text-[2.75rem]">
            {isToday ? `${greeting()}${name ? `, ${name}` : ""}` : formatLongDate(date)}
          </h1>
          <p className="mt-1 text-sm text-ink-soft">{isToday ? formatLongDate(date) : "Viewing a past day. You can still add or edit entries."}</p>
        </div>
        <DateNav
          date={date}
          onChange={(d) => {
            setDate(d);
            setAdding(null);
          }}
        />
      </div>

      <WeekStrip
        date={date}
        onChange={(d) => {
          setDate(d);
          setAdding(null);
        }}
      />

      {diaryQuery.isError && <ErrorText>Couldn't load this day. Check your connection and try again.</ErrorText>}

      {diaryQuery.isLoading ? <Skeleton className="h-72 w-full rounded-[1.75rem]" /> : <SummaryHero totals={totals} goal={goal} />}

      <WaterCard date={date} />

      <div className="mb-4 mt-12 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-3xl text-ink">Meals</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={copyPreviousDay} disabled={copyDay.isPending}>
            {copyDay.isPending ? "Copying…" : date === todayString() ? "Copy yesterday" : "Copy previous day"}
          </Button>
          <Link to="/quick-add" className="md:hidden">
            <Button variant="secondary">Quick add</Button>
          </Link>
          <Button onClick={() => openAdd(defaultMealForNow())}>+ Add food</Button>
        </div>
      </div>

      {adding && (
        <AddPanel
          key={adding.n}
          date={date}
          initialMeal={adding.meal}
          onClose={() => setAdding(null)}
          onDone={(message) => {
            setAdding(null);
            push("success", message);
          }}
        />
      )}

      {diaryQuery.isLoading ? (
        <div className="flex flex-col gap-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {MEALS.map((meal) => (
            <MealSection
              key={meal}
              meal={meal}
              entries={entries.filter((e) => e.meal === meal)}
              onAdd={openAdd}
              onRemove={removeEntry}
            />
          ))}
          {/* Entries saved under "Other" count toward the day's totals, so they
              must be visible (and removable) even though you can't add to it. */}
          {entries.some((e) => e.meal === "CUSTOM") && (
            <MealSection
              meal="CUSTOM"
              entries={entries.filter((e) => e.meal === "CUSTOM")}
              onAdd={openAdd}
              onRemove={removeEntry}
              canAdd={false}
            />
          )}
        </div>
      )}
    </div>
  );
}
