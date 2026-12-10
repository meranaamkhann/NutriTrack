import { useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { useTheme, type ThemePref } from "../lib/theme";
import { useAccount, useProfile } from "../lib/queries";
import { Icon, LogoMark, type IconName } from "./icons";
import { OfflineNotice } from "./OfflineNotice";
import { Sheet } from "./Sheet";
import { VerifyBanner } from "./VerifyBanner";

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
}

// What you do every day.
const NAV_MAIN: NavItem[] = [
  { to: "/", label: "Diary", icon: "calendar", end: true },
  { to: "/foods", label: "Foods", icon: "apple" },
  { to: "/recipes", label: "Recipes", icon: "book" },
  { to: "/weight", label: "Weight", icon: "activity" },
  { to: "/progress", label: "Progress", icon: "chart" }
];

// You and your account.
const NAV_YOU: NavItem[] = [
  { to: "/profile", label: "Profile", icon: "user" },
  { to: "/targets", label: "Daily targets", icon: "target" },
  { to: "/security", label: "Security", icon: "shield" },
  { to: "/settings", label: "Settings", icon: "sliders" }
];

// Phones have room for four tabs plus "More".
const NAV_ADMIN: NavItem = { to: "/admin", label: "Food review", icon: "check" };

const NAV_TABS: NavItem[] = [NAV_MAIN[0], NAV_MAIN[1], NAV_MAIN[2], NAV_MAIN[4]];
const MORE_BASE: NavItem[] = [NAV_MAIN[3], ...NAV_YOU];

function SideLink({ item }: { item: NavItem }) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
          isActive ? "bg-mark text-pine" : "text-ink-soft hover:bg-wash hover:text-ink"
        }`
      }
    >
      <Icon name={item.icon} size={18} />
      {item.label}
    </NavLink>
  );
}

function ThemeSwitch() {
  const { pref, choose } = useTheme();
  const options: { id: ThemePref; label: string; icon: IconName }[] = [
    { id: "system", label: "Match system", icon: "monitor" },
    { id: "light", label: "Light", icon: "sun" },
    { id: "dark", label: "Dark", icon: "moon" }
  ];
  return (
    <div role="group" aria-label="Theme" className="flex rounded-xl bg-wash p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-label={o.label}
          aria-pressed={pref === o.id}
          title={o.label}
          onClick={() => choose(o.id)}
          className={`flex flex-1 items-center justify-center rounded-lg py-1.5 transition-colors ${pref === o.id ? "bg-surface text-ink shadow-sm" : "text-ink-soft hover:text-ink"}`}
        >
          <Icon name={o.icon} size={16} />
        </button>
      ))}
    </div>
  );
}

function Footer() {
  return (
    <footer className="mt-16 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-soft">
      <span>Estimates only, not medical advice.</span>
      <Link to="/terms" className="underline underline-offset-4 hover:text-ink">Terms</Link>
      <Link to="/privacy" className="underline underline-offset-4 hover:text-ink">Privacy</Link>
    </footer>
  );
}

export function AppShell() {
  const { logout } = useAuth();
  const account = useAccount();
  const profile = useProfile();
  const label = profile.data?.displayName?.trim() || account.data?.email || "";
  const [moreOpen, setMoreOpen] = useState(false);
  const { pathname } = useLocation();
  const isAdmin = account.data?.role === "ADMIN";
  const youItems = isAdmin ? [...NAV_YOU, NAV_ADMIN] : NAV_YOU;
  const NAV_MORE = isAdmin ? [...MORE_BASE, NAV_ADMIN] : MORE_BASE;
  const moreActive = NAV_MORE.some((item) => pathname === item.to || pathname.startsWith(`${item.to}/`));

  return (
    <div className="min-h-screen md:grid md:grid-cols-[16rem_1fr]">
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      {/* Desktop: a fixed side rail, so the account never competes with the page. */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-line bg-surface px-5 py-7 md:flex">
        <Link to="/" className="flex items-center gap-2.5 px-2">
          <LogoMark size={30} />
          <span className="text-lg font-semibold tracking-tight">NutriTrack</span>
        </Link>

        <Link
          to="/quick-add"
          className="mt-8 flex items-center justify-center gap-2 rounded-xl bg-pine px-4 py-2.5 text-sm font-semibold text-on-pine transition-colors hover:bg-pine-deep"
        >
          <Icon name="zap" size={16} />
          Describe a meal
        </Link>

        <nav className="mt-6 flex flex-col gap-0.5" aria-label="Main">
          {NAV_MAIN.map((item) => (
            <SideLink key={item.to} item={item} />
          ))}
        </nav>

        <nav className="mt-5 flex flex-col gap-0.5 border-t border-line pt-5" aria-label="Account">
          {youItems.map((item) => (
            <SideLink key={item.to} item={item} />
          ))}
        </nav>

        <div className="mt-auto border-t border-line pt-5">
          <ThemeSwitch />
          <div className="mt-4 flex items-center gap-3 px-1">
            <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-mark text-sm font-semibold text-pine">
              {(label[0] ?? "?").toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-ink" title={label}>
                {label}
              </p>
              <button onClick={() => logout()} className="text-xs text-ink-soft underline-offset-4 hover:text-ink hover:underline">
                Log out
              </button>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        {/* Phones: a slim top bar and a bottom tab bar. */}
        <header className="flex items-center justify-between border-b border-line bg-surface px-5 py-3 md:hidden">
          <Link to="/" className="flex items-center gap-2">
            <LogoMark size={26} />
            <span className="font-semibold tracking-tight">NutriTrack</span>
          </Link>
          <button onClick={() => logout()} className="text-sm text-ink-soft">
            Log out
          </button>
        </header>

        <OfflineNotice />
        <VerifyBanner />
        <main id="main" className="mx-auto w-full max-w-[46rem] flex-1 px-5 pb-28 pt-8 md:px-10 md:pb-16 md:pt-14">
          <Outlet />
          <Footer />
        </main>
      </div>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-surface/95 backdrop-blur md:hidden">
        {NAV_TABS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium ${isActive ? "text-pine" : "text-ink-soft"}`
            }
          >
            <Icon name={item.icon} size={20} />
            {item.label}
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-haspopup="dialog"
          className={`flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium ${moreActive ? "text-pine" : "text-ink-soft"}`}
        >
          <Icon name="more" size={20} />
          More
        </button>
      </nav>

      {moreOpen && (
        <Sheet title="More" onClose={() => setMoreOpen(false)}>
          <nav aria-label="More" className="flex flex-col gap-0.5">
            {NAV_MORE.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMoreOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-3 text-base font-medium transition-colors ${isActive ? "bg-mark text-pine" : "text-ink hover:bg-wash"}`
                }
              >
                <Icon name={item.icon} size={20} />
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="mt-6 border-t border-line pt-5">
            <ThemeSwitch />
            <button onClick={() => logout()} className="mt-4 w-full rounded-xl border border-line px-4 py-3 text-sm font-medium text-ink hover:bg-wash">
              Log out
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
