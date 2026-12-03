import { useCallback, useEffect, useState } from "react";

export type ThemePref = "system" | "light" | "dark";
const KEY = "nt_theme";

function read(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

export function applyTheme(pref: ThemePref) {
  const root = document.documentElement;
  if (pref === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", pref);
}

// Apply the saved choice before the first paint of the app.
export function initTheme() {
  applyTheme(read());
}

export function useTheme() {
  const [pref, setPref] = useState<ThemePref>(read);
  useEffect(() => applyTheme(pref), [pref]);
  const choose = useCallback((next: ThemePref) => {
    try {
      if (next === "system") localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, next);
    } catch {
      /* storage unavailable: the choice just lasts for this visit */
    }
    setPref(next);
  }, []);
  return { pref, choose };
}
