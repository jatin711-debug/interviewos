"use client";

// Light and dark colours. The choice lives in localStorage; the theme in use is mirrored onto
// <html data-theme>, which app/globals.css reads. THEME_SCRIPT runs in <head> before the first
// paint, so a light page never flashes dark. Dark is the default.
import { useSyncExternalStore } from "react";
import { THEME_KEY } from "@/lib/theme-script";

export const THEME_CHOICES = ["light", "dark", "system"] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number];
export type Theme = "light" | "dark";

const CHANGED = "interviewos:theme-changed";
const systemLight = () => window.matchMedia("(prefers-color-scheme: light)");

export function readThemeChoice(): ThemeChoice {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    return stored === "light" || stored === "system" ? stored : "dark";
  } catch { return "dark"; }
}

function apply(choice: ThemeChoice) {
  const theme: Theme = choice === "system" ? (systemLight().matches ? "light" : "dark") : choice;
  document.documentElement.setAttribute("data-theme", theme);
  window.dispatchEvent(new CustomEvent(CHANGED));
}

export function chooseTheme(choice: ThemeChoice) {
  try { localStorage.setItem(THEME_KEY, choice); } catch { /* still applied for this page */ }
  apply(choice);
}

/** Follows the device setting and changes made in other tabs. Mounted once, by the sidebar. */
export function watchTheme(): () => void {
  const update = () => apply(readThemeChoice());
  const onStorage = (event: StorageEvent) => { if (event.key === THEME_KEY || event.key === null) update(); };
  const query = systemLight();
  update();
  query.addEventListener("change", update);
  window.addEventListener("storage", onStorage);
  return () => {
    query.removeEventListener("change", update);
    window.removeEventListener("storage", onStorage);
  };
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  return () => window.removeEventListener(CHANGED, onChange);
}
const currentTheme = (): Theme => document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";

/** The theme in use, for code that can't use CSS variables (the editor and Mermaid diagrams). */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, currentTheme, () => "dark");
}

/** What the user picked, which may be "system". */
export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore(subscribe, readThemeChoice, () => "dark");
}
