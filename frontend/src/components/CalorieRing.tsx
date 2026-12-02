import type { ReactNode } from "react";

// A thin ring that fills as the day's calories are eaten. It sits on a
// soft track, turns brick-red only when you go over, and carries its own
// label so the number is the first thing you read.
export function CalorieRing({
  consumed,
  target,
  children
}: {
  consumed: number;
  target: number | null;
  children?: ReactNode;
}) {
  const size = 188;
  const stroke = 9;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = target ? Math.min(consumed / target, 1) : 0;
  const over = target ? consumed > target : false;

  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-label="Calories eaten"
      aria-valuemin={0}
      aria-valuemax={target ?? undefined}
      aria-valuenow={Math.round(consumed)}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} stroke="var(--color-wash)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={over ? "var(--color-alert)" : "var(--color-pine)"}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - ratio)}
          strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 700ms cubic-bezier(0.2, 0.7, 0.2, 1)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}
