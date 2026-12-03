import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { LogoMark } from "./icons";

// The brand moment: concentric rings, echoing the calorie ring on the diary.
function Rings() {
  return (
    <svg viewBox="0 0 400 400" className="pointer-events-none absolute -bottom-24 -right-24 w-[34rem] opacity-60" aria-hidden="true">
      {[170, 130, 90].map((r, i) => (
        <circle
          key={r}
          cx="200"
          cy="200"
          r={r}
          fill="none"
          stroke="#ffffff"
          strokeOpacity={0.16 + i * 0.06}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={`${r * 5.2} ${r * 6.3}`}
          transform="rotate(-90 200 200)"
        />
      ))}
    </svg>
  );
}

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen bg-surface lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-brand-panel p-14 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3">
          <LogoMark size={34} />
          <span className="text-lg font-semibold tracking-tight">NutriTrack</span>
        </div>
        <div className="relative z-10 max-w-md">
          <h2 className="font-display text-[4.25rem] leading-[1.02]">Know what&rsquo;s on your plate.</h2>
          <p className="mt-6 max-w-sm text-base leading-relaxed text-white/75">
            Log a meal in seconds. See your calories and macros against a target built for your body, and watch the trend over weeks.
          </p>
        </div>
        <p className="relative z-10 text-xs text-white/55">Estimates only, not medical advice.</p>
        <Rings />
      </aside>

      <main className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-10 flex items-center gap-2.5 lg:hidden">
            <LogoMark size={30} />
            <span className="text-lg font-semibold tracking-tight">NutriTrack</span>
          </div>
          <h1 className="font-display text-4xl leading-tight">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-ink-soft">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          <p className="mt-12 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-soft">
            <span>Estimates only, not medical advice.</span>
            <Link to="/terms" className="underline underline-offset-4 hover:text-ink">Terms</Link>
            <Link to="/privacy" className="underline underline-offset-4 hover:text-ink">Privacy</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
