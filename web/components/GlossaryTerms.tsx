"use client";

import { useEffect } from "react";
import type { GlossTerm } from "@/lib/glossary";

/** Where a term is not marked: Arabic, headings, links, buttons, the popovers themselves, translations. */
const SKIP = "[lang=ar], h1, h2, h3, h4, a, button, [popover], .translation, .original, script, style";

/**
 * Marks the first place each glossary term appears in the section being read, as a button that opens
 * the author's definition (native popover: no positioning code, light dismiss, Esc closes). Runs
 * after load on the static text, so the search index and the copy buttons see the text unchanged.
 */
export function GlossaryTerms({ terms, labels }: { terms: GlossTerm[]; labels: { kicker: string; more: string } }) {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>("#reader [data-chunk] .prose-ur");
    if (!root || !("popover" in HTMLElement.prototype)) return;
    const made: HTMLElement[] = [];
    for (const t of terms) {
      const re = new RegExp(t.pattern, "u");
      const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (n.parentElement?.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
      });
      for (let node = walk.nextNode() as Text | null; node; node = walk.nextNode() as Text | null) {
        const m = re.exec(node.data);
        if (!m) continue;
        const id = `gloss-${t.slug}`;
        const word = node.splitText(m.index);
        word.splitText(m[0].length);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "gloss-term";
        btn.setAttribute("popovertarget", id);
        btn.textContent = word.data;
        word.replaceWith(btn);
        const pop = document.createElement("div");
        pop.id = id;
        pop.setAttribute("popover", "");
        pop.className = "gloss-pop";
        pop.dir = "rtl";
        pop.lang = "ur";
        const head = Object.assign(document.createElement("p"), { className: "gloss-kicker", textContent: `${labels.kicker} — ${t.source}` });
        const term = Object.assign(document.createElement("p"), { className: "gloss-name", textContent: t.term });
        const def = Object.assign(document.createElement("p"), { textContent: t.def });
        const more = Object.assign(document.createElement("a"), { href: t.href, textContent: labels.more, className: "gloss-more" });
        pop.append(head, term, def, more);
        document.body.append(pop);
        made.push(btn, pop);
        break;
      }
    }
    return () => made.forEach((el) => (el.tagName === "BUTTON" ? el.replaceWith(el.textContent ?? "") : el.remove()));
  }, [terms, labels]);
  return null;
}
