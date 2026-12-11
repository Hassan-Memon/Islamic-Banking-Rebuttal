"use client";

import { useEffect } from "react";

/**
 * Continuous reading. Near the end of a section the next one (by the page's own "next" link, so a
 * primer's وجہ units stay whole) is fetched as static HTML and appended.
 *
 * Every section is still its own page with prev/next links: search engines and readers without
 * JavaScript get those. Which section is being read (address bar, tab title, فہرست) is followed by
 * the side index (components/SideIndexClient.tsx), told of each new section by a "reader:appended"
 * event. With this running, html.continuous hides the pager; if loading stops early
 * (limit or error) a link to the section that would have come next ends the text.
 */
const MAX_SECTIONS = 30;

export function ContinuousReader({ nextLabel }: { nextLabel: string }) {
  useEffect(() => {
    const reader = document.getElementById("reader");
    const host = document.getElementById("continuation");
    const sentinel = document.getElementById("continuation-end");
    if (!reader || !host || !sentinel) return;
    const html = document.documentElement;
    html.classList.add("continuous");

    let next = reader.querySelector<HTMLAnchorElement>("[data-pager] a[data-next]")?.getAttribute("href") ?? null;
    let loading = false;
    let loaded = 0;
    const controller = new AbortController();

    // ── Loading the next section ──────────────────────────────────
    async function loadNext() {
      if (loading || !next || loaded >= MAX_SECTIONS) return;
      loading = true;
      try {
        const res = await fetch(next, { signal: controller.signal });
        if (!res.ok) throw new Error(String(res.status));
        const doc = new DOMParser().parseFromString(await res.text(), "text/html");
        const chunk = doc.querySelector<HTMLElement>("#reader [data-chunk]");
        if (!chunk) throw new Error("no content");
        // Page controls are React components; a copy would be inert, so it is left out.
        chunk.querySelectorAll("[data-page-only]").forEach((el) => el.remove());
        const part = document.createElement("section");
        part.className = "continued";
        part.dataset.chunk = "";
        Object.assign(part.dataset, { ...chunk.dataset, href: next, title: doc.title });
        part.append(...Array.from(chunk.childNodes).map((n) => document.importNode(n, true)));
        host!.append(part);
        // The side index (components/SideIndexClient.tsx) follows the new section from here.
        document.dispatchEvent(new CustomEvent("reader:appended", { detail: { slug: part.dataset.slug } }));
        loaded += 1;
        next = doc.querySelector<HTMLAnchorElement>("#reader [data-pager] a[data-next]")?.getAttribute("href") ?? null;
      } catch {
        next = null; // network or parse trouble: the pager comes back so the reader can go on by hand
      }
      loading = false;
      if (!next || loaded >= MAX_SECTIONS) {
        stop();
        if (next) {
          // Stopped early (limit or error): offer the section that would have come next.
          const more = document.createElement("a");
          more.href = next;
          more.className = "card mt-10 block p-4 text-center font-bold text-accent";
          more.textContent = nextLabel;
          host!.append(more);
        }
        return;
      }
      check(); // a short section can leave the end in reach: keep going without waiting for a scroll
    }

    // Measured on scroll rather than with an IntersectionObserver: an empty marker that moves while
    // content is appended does not reliably report entering the zone again.
    let frame = 0;
    function check() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (sentinel!.getBoundingClientRect().top < window.innerHeight + 1200) void loadNext();
      });
    }
    function stop() {
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    }
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check, { passive: true });
    check();

    return () => {
      controller.abort();
      stop();
      cancelAnimationFrame(frame);
      html.classList.remove("continuous");
    };
  }, [nextLabel]);

  return null;
}
