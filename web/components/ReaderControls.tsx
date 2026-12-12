"use client";

import { useEffect } from "react";
import { usePref, writePref } from "@/lib/prefs";

const SIZES = ["sm", "md", "lg"] as const;
type Size = (typeof SIZES)[number];
const THEMES = ["light", "sepia", "dark"] as const;
type Theme = (typeof THEMES)[number];
const ICON: Record<Theme, string> = { light: "☀", sepia: "◐", dark: "☾" };
export type ControlLabels = { smaller: string; larger: string; theme: Record<Theme, string> };

/**
 * Theme (light / sepia / dark) and reading size, kept in localStorage. Also the search shortcut:
 * "/" or Ctrl+K focuses the page's search box, or opens the search page when there is none.
 */
export function ReaderControls({ searchHref, labels }: { searchHref: string; labels: ControlLabels }) {
  const saved = usePref("theme", "light") as Theme;
  const theme: Theme = THEMES.includes(saved) ? saved : "light";
  const nextTheme = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
  const size = (usePref("size", "md") as Size) || "md";
  const i = Math.max(0, SIZES.indexOf(size));

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement;
      const typing = el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
      const slash = e.key === "/" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey;
      const ctrlK = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k";
      if (!slash && !ctrlK) return;
      e.preventDefault();
      const box = document.getElementById("q") as HTMLInputElement | null;
      if (box) box.focus();
      else window.location.href = searchHref;
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [searchHref]);

  const btn = "rounded-md border border-rule px-2 leading-8 text-sm hover:border-accent hover:text-accent";
  return (
    <div className="flex items-center gap-2" dir="ltr">
      {/* The accessible name starts with what is seen («A−»), as speech control expects; the rest says what it does. */}
      <button type="button" className={btn} aria-label={`A− ${labels.smaller}`} title={labels.smaller} onClick={() => writePref("size", SIZES[Math.max(0, i - 1)])}>
        A−
      </button>
      <button type="button" className={btn} aria-label={`A+ ${labels.larger}`} title={labels.larger} onClick={() => writePref("size", SIZES[Math.min(2, i + 1)])}>
        A+
      </button>
      <button type="button" className={btn} aria-label={labels.theme[nextTheme]} title={labels.theme[nextTheme]} onClick={() => writePref("theme", nextTheme)}>
        {ICON[nextTheme]}
      </button>
    </div>
  );
}
