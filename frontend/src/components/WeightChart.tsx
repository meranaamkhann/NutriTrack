import { formatShortDate, fromDateString } from "../lib/dates";

export interface WeightPoint {
  date: string;
  value: number;
}

// A plain SVG line chart: no chart library, so nothing extra to ship or patch.
export function WeightChart({ points, goal, unit }: { points: WeightPoint[]; goal: number | null; unit: string }) {
  const W = 640;
  const H = 240;
  const pad = { l: 44, r: 16, t: 16, b: 30 };

  const values = points.map((p) => p.value);
  const lo0 = Math.min(...values, ...(goal !== null ? [goal] : []));
  const hi0 = Math.max(...values, ...(goal !== null ? [goal] : []));
  const span = Math.max(hi0 - lo0, 1);
  const lo = lo0 - span * 0.15;
  const hi = hi0 + span * 0.15;

  const t0 = fromDateString(points[0].date).getTime();
  const t1 = fromDateString(points[points.length - 1].date).getTime();
  const x = (date: string) => {
    if (t1 === t0) return (pad.l + (W - pad.r)) / 2;
    return pad.l + ((fromDateString(date).getTime() - t0) / (t1 - t0)) * (W - pad.l - pad.r);
  };
  const y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);

  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const area = `${line} L${x(points[points.length - 1].date).toFixed(1)},${H - pad.b} L${x(points[0].date).toFixed(1)},${H - pad.b} Z`;
  const ticks = [lo + (hi - lo) * 0.1, (lo + hi) / 2, hi - (hi - lo) * 0.1];
  const last = points[points.length - 1];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Weight over time, latest ${last.value} ${unit}`}>
      <defs>
        <linearGradient id="wfill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--color-pine)" stopOpacity="0.22" />
          <stop offset="100%" stopColor="var(--color-pine)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeWidth="1" />
          <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--color-ink-soft)">
            {Math.round(t * 10) / 10}
          </text>
        </g>
      ))}
      {goal !== null && (
        <g>
          <line x1={pad.l} x2={W - pad.r} y1={y(goal)} y2={y(goal)} stroke="var(--color-ochre)" strokeWidth="1.5" strokeDasharray="5 5" />
          <text x={W - pad.r} y={y(goal) - 6} textAnchor="end" fontSize="11" fill="var(--color-ochre)">
            Goal {goal} {unit}
          </text>
        </g>
      )}
      {points.length > 1 && <path d={area} fill="url(#wfill)" />}
      <path d={line} fill="none" stroke="var(--color-pine)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p) => (
        <circle key={p.date} cx={x(p.date)} cy={y(p.value)} r={p === last ? 5 : 3} fill={p === last ? "var(--color-pine)" : "var(--color-surface)"} stroke="var(--color-pine)" strokeWidth="2">
          <title>{`${formatShortDate(p.date)}: ${p.value} ${unit}`}</title>
        </circle>
      ))}
      <text x={pad.l} y={H - 8} fontSize="11" fill="var(--color-ink-soft)">
        {formatShortDate(points[0].date)}
      </text>
      {points.length > 1 && (
        <text x={W - pad.r} y={H - 8} textAnchor="end" fontSize="11" fill="var(--color-ink-soft)">
          {formatShortDate(last.date)}
        </text>
      )}
    </svg>
  );
}
