"use client";

import { usePref, writePref } from "@/lib/prefs";

const SIZES = ["sm", "md", "lg"] as const;
type Size = (typeof SIZES)[number];

/** Light/dark theme and reading size. Preferences persist in localStorage. */
export function ReaderControls() {
  const theme = usePref("theme", "light") === "dark" ? "dark" : "light";
  const size = (usePref("size", "md") as Size) || "md";
  const i = Math.max(0, SIZES.indexOf(size));

  const btn = "rounded-md border border-rule px-2 leading-8 text-sm hover:border-accent hover:text-accent";
  return (
    <div className="flex items-center gap-2" dir="ltr">
      <button type="button" className={btn} aria-label="Smaller text" onClick={() => writePref("size", SIZES[Math.max(0, i - 1)])}>
        A−
      </button>
      <button type="button" className={btn} aria-label="Larger text" onClick={() => writePref("size", SIZES[Math.min(2, i + 1)])}>
        A+
      </button>
      <button
        type="button"
        className={btn}
        aria-label={theme === "dark" ? "Light mode" : "Dark mode"}
        onClick={() => writePref("theme", theme === "dark" ? "light" : "dark")}
      >
        {theme === "dark" ? "☀" : "☾"}
      </button>
    </div>
  );
}
