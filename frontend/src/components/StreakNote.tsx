import { computeStreak, daysLoggedInLast } from "../lib/habits";
import { useLoggedDays } from "../lib/queries";
import { Icon } from "./icons";

// Reports consistency, quietly. It only ever says what happened; it never warns
// that a streak is "at risk" or scolds a gap, because pressure like that is how
// food tracking turns unhealthy.
export function StreakNote() {
  const { logged, today, ready } = useLoggedDays();
  if (!ready) return null;
  const { days } = computeStreak(logged, today);
  const week = daysLoggedInLast(logged, today, 7);
  if (days < 2 && week < 3) return null;

  return (
    <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-soft">
      <Icon name="flame" size={15} className="text-ochre" />
      <span>
        {days >= 2 ? (
          <>
            <span className="font-medium text-ink">{days} days in a row</span>, {week} of the last 7 logged
          </>
        ) : (
          <>
            <span className="font-medium text-ink">{week} of the last 7 days</span> logged
          </>
        )}
      </span>
    </p>
  );
}
