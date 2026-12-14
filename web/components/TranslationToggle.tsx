"use client";

import { usePref, writePref } from "@/lib/prefs";

type Option = { value: string; label: string; lang?: string };

/**
 * Urdu pages: show the English or Arabic translation under each block, or none (name="translation").
 * English/Arabic pages: show the Urdu original under each block (name="original").
 * The text is always in the HTML, so search engines index it; this only changes what is visible.
 * The choice is remembered and applied before first paint (html[data-translation] / [data-original]).
 */
export function DisplayToggle({ name, label, options }: { name: "translation" | "original" | "arabic"; label: string; options: Option[] }) {
  const value = usePref(name, "off");
  return (
    <div role="group" aria-label={label} className="inline-flex items-center overflow-hidden rounded-md border border-rule text-sm">
      <span className="px-2 text-muted">{label}</span>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          lang={o.lang}
          aria-pressed={value === o.value}
          onClick={() => writePref(name, o.value)}
          className={`px-3 leading-8 ${value === o.value ? "bg-accent text-paper" : "hover:text-accent"} ${o.lang === "en" ? "font-latin" : ""}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
