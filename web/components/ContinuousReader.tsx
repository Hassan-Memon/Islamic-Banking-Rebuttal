"use client";

import { useEffect } from "react";

/**
 * Continuous reading. Near the end of a section the next one (by the page's own "next" link, so a
 * primer's وجہ units stay whole) is fetched as static HTML and appended. While reading, the address
 * bar, the tab title and the فہرست highlight follow the section on screen.
 *
 * Every section is still its own page with prev/next links: search engines and readers without
 * JavaScript get those. With this running, html.continuous hides the pager; if loading stops early
 * (limit or error) a link to the section that would have come next ends the text.
 */
const MAX_SECTIONS = 30;

export function ContinuousReader({ book, nextLabel }: { book: string; nextLabel: string }) {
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

    // ── Which section is being read ───────────────────────────────
    let active = reader.dataset.slug ?? "";
    function activate(el: HTMLElement) {
      const slug = el.dataset.slug;
      if (!slug || slug === active) return;
      active = slug;
      if (el.dataset.href) history.replaceState(history.state, "", el.dataset.href);
      if (el.dataset.title) document.title = el.dataset.title;
      const links = document.querySelectorAll<HTMLAnchorElement>("[data-outline] a[data-slug]");
      links.forEach((a) => {
        a.removeAttribute("aria-current");
        a.classList.remove("font-bold", "text-accent"); // the server marks the page's own section this way
      });
      const link = document.querySelector<HTMLAnchorElement>(`[data-outline] a[data-slug="${slug}"]`)
        ?? document.querySelector<HTMLAnchorElement>(`[data-outline] a[data-slug="${el.dataset.parent}"]`);
      if (link) {
        link.setAttribute("aria-current", "page");
        const box = link.closest<HTMLElement>("[data-outline-scroll]");
        if (box) box.scrollTop = link.offsetTop - box.clientHeight / 3; // move the list, not the page
      }
      try {
        const key = `read:${book}`;
        const read = new Set<string>(JSON.parse(localStorage.getItem(key) || "[]"));
        read.add(slug);
        localStorage.setItem(key, JSON.stringify([...read]));
      } catch {
        /* private mode */
      }
    }
    const spy = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && activate(e.target as HTMLElement)),
      { rootMargin: "-35% 0px -60% 0px" },
    );
    const first = reader.querySelector<HTMLElement>("[data-chunk]")!;
    first.dataset.title = document.title; // so scrolling back up restores this page's title
    spy.observe(first);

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
        spy.observe(part);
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
      spy.disconnect();
      stop();
      cancelAnimationFrame(frame);
      html.classList.remove("continuous");
    };
  }, [book, nextLabel]);

  return null;
}
