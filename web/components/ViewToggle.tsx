"use client";

import { useState } from "react";

/** "صرف عنوانات / مکمل" — collapse the body to skim the argument's structure first. */
export function ViewToggle({ labels }: { labels: { group: string; full: string; headings: string } }) {
  const [view, setView] = useState<"full" | "headings">("full");
  function set(v: "full" | "headings") {
    document.getElementById("reader")?.setAttribute("data-view", v);
    setView(v);
  }
  const base = "px-3 leading-8 text-sm";
  return (
    <div role="group" aria-label={labels.group} className="inline-flex overflow-hidden rounded-md border border-rule">
      <button type="button" aria-pressed={view === "full"} onClick={() => set("full")}
        className={`${base} ${view === "full" ? "bg-accent text-paper" : "hover:text-accent"}`}>{labels.full}</button>
      <button type="button" aria-pressed={view === "headings"} onClick={() => set("headings")}
        className={`${base} ${view === "headings" ? "bg-accent text-paper" : "hover:text-accent"}`}>{labels.headings}</button>
    </div>
  );
}
