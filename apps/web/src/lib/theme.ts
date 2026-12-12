"use client";

// Dark mode for the logged-in app. The landing page stays light (its demo video is light).
// The choice lives in localStorage; with no choice, we follow the computer's setting.
import { useLayoutEffect, useState } from "react";
import { DARK_QUERY, THEME_KEY as KEY } from "./theme-script";

export type Theme = "light" | "dark";

function storedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null; // storage blocked (some privacy settings)
  }
}

/** Used once, by the app shell: applies the theme while you're in the app, removes it when you leave. */
export function useAppTheme() {
  const [theme, setTheme] = useState<Theme | null>(null); // null until we're in the browser

  // Layout effect: runs before the browser draws, so switching never shows a flash.
  useLayoutEffect(() => {
    const root = document.documentElement;
    const media = matchMedia(DARK_QUERY);
    const apply = () => {
      const next = storedTheme() ?? (media.matches ? "dark" : "light");
      root.dataset.theme = next;
      setTheme(next);
    };
    apply();
    // Until you pick one, follow the computer when it switches (e.g. at sunset).
    media.addEventListener("change", apply);
    return () => {
      media.removeEventListener("change", apply);
      delete root.dataset.theme; // back to light outside the app
    };
  }, []);

  function toggle() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // can't remember it; it still applies until the page reloads
    }
    document.documentElement.dataset.theme = next;
    setTheme(next);
  }

  return { theme, toggle };
}
