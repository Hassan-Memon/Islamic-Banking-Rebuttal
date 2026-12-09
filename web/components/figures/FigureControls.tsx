"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Step-through for a figure: shows its steps one at a time (the server HTML shows them all, so the
 * figure reads fully without JavaScript and in continuous reading's copied sections).
 */
export function FigureStepper({ total, labels }: {
  total: number;
  labels: { prev: string; next: string; all: string; replay: string; /** e.g. "قدم {i} از {n}" */ stepOf: string };
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(1);
  const [all, setAll] = useState(false);

  useEffect(() => {
    const fig = ref.current?.closest<HTMLElement>("[data-viz]");
    if (!fig) return;
    fig.toggleAttribute("data-stepping", !all);
    fig.querySelectorAll<HTMLElement>("[data-step-n]").forEach((el) => {
      el.toggleAttribute("data-on", all || Number(el.dataset.stepN) <= step);
    });
  }, [step, all]);

  const ur = (n: number) => String(n).replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
  const btn = "rounded-md border border-rule px-3 leading-8 text-sm hover:border-accent hover:text-accent disabled:opacity-40";
  return (
    <div ref={ref} className="viz-controls" role="group">
      <button type="button" className={btn} disabled={all || step <= 1} onClick={() => setStep((s) => s - 1)}>{labels.prev}</button>
      <span className="text-sm text-muted" aria-live="polite">{all ? labels.all : labels.stepOf.replace("{i}", ur(step)).replace("{n}", ur(total))}</span>
      {step < total && !all
        ? <button type="button" className={`${btn} border-accent text-accent`} onClick={() => setStep((s) => s + 1)}>{labels.next}</button>
        : <button type="button" className={btn} onClick={() => { setAll(false); setStep(1); }}>{labels.replay}</button>}
      {!all && <button type="button" className={btn} onClick={() => setAll(true)}>{labels.all}</button>}
    </div>
  );
}

/** Hover / focus tooltip for chart marks carrying data-tip, positioned over the chart. */
export function ChartTooltip() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tip = ref.current;
    const box = tip?.parentElement;
    if (!tip || !box) return;
    let active: Element | null = null;
    const show = (target: Element | null) => {
      const mark = target?.closest<SVGElement>("[data-tip]");
      if (active && active !== mark) active.removeAttribute("data-hover");
      if (!mark) { tip.hidden = true; active = null; return; }
      active = mark;
      mark.setAttribute("data-hover", "");
      tip.textContent = mark.dataset.tip ?? "";
      tip.hidden = false;
      const r = mark.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      tip.style.left = `${Math.min(Math.max(r.left + r.width / 2 - b.left, 60), b.width - 60)}px`;
      tip.style.top = `${Math.max(r.top - b.top - 8, 0)}px`;
    };
    const move = (e: PointerEvent) => show(e.target as Element);
    const leave = () => show(null);
    const focus = (e: FocusEvent) => show(e.target as Element);
    box.addEventListener("pointermove", move);
    box.addEventListener("pointerleave", leave);
    box.addEventListener("focusin", focus);
    box.addEventListener("focusout", leave);
    return () => {
      box.removeEventListener("pointermove", move);
      box.removeEventListener("pointerleave", leave);
      box.removeEventListener("focusin", focus);
      box.removeEventListener("focusout", leave);
    };
  }, []);
  return <div ref={ref} className="viz-tip" role="status" hidden />;
}
