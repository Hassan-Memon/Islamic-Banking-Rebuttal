"use client";

import { useEffect } from "react";

/**
 * One listener per reader page for every "copy with reference" button (buttons are plain server
 * HTML with data-copy, so hundreds of blocks cost no hydration). Copies the block's text, its
 * printed reference, the page title and a link to the exact block.
 */
export function CopyHandler({ title, copiedLabel }: { title: string; copiedLabel: string }) {
  useEffect(() => {
    async function onClick(e: MouseEvent) {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-copy]");
      if (!btn) return;
      const block = btn.closest<HTMLElement>("[data-block]");
      if (!block) return;
      // Only the block's own main text, not the hidden secondary language.
      const own = (sel: string) =>
        [...block.querySelectorAll<HTMLElement>(sel)].filter((el) => !el.closest(".translation, .original"));
      const text = own("[data-copy-text]").map((el) => el.innerText.trim()).join("\n");
      const cite = own("[data-copy-cite]").map((el) => el.innerText.trim()).join(" ");
      const url = `${location.origin}${location.pathname}#${block.id}`;
      const out = [text, cite, `— ${title}`, url].filter(Boolean).join("\n");
      try {
        await navigator.clipboard.writeText(out);
        const old = btn.getAttribute("aria-label") ?? "";
        btn.dataset.copied = "1";
        btn.setAttribute("aria-label", copiedLabel);
        setTimeout(() => { delete btn.dataset.copied; btn.setAttribute("aria-label", old); }, 1500);
      } catch {
        /* clipboard blocked (e.g. insecure origin): nothing to do */
      }
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [title, copiedLabel]);
  return null;
}
