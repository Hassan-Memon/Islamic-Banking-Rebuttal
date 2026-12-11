"use client";

import { useEffect } from "react";
import { matchRange, pickActive } from "@/lib/toc-core";

/**
 * What the side index does once JavaScript runs (markup: components/SideIndex.tsx):
 *  - follows the section being read: the last target whose top has passed a reading line under the
 *    sticky header (the page's own section, sections appended by continuous reading, a primer
 *    unit's parts); moves the marker, opens that entry's level 2, keeps the row in view inside the
 *    list's own box, and updates the address bar and tab title (history.replaceState);
 *  - jumps to sections already on the page (others are plain links), with the marker locked on
 *    the choice while the page scrolls, and a correction if lazily laid-out text moved the target;
 *  - filters, shows reading progress, remembers read sections and the last place per book;
 *  - below 1024px: opens the list as a bottom sheet (focus trap, Esc, swipe down, scroll lock),
 *    from the summary row or from a pill that hides while the reader scrolls down.
 * One rAF-throttled scroll handler; no layout reads outside it except on user action.
 */
export function SideIndexClient({ labels, digitSet }: {
  labels: { progress: string; open: string; close: string };
  /** "۰۱۲…" or "٠١٢…" for the page's digits; empty for Latin. */
  digitSet: string;
}) {
  useEffect(() => {
    const toc = document.getElementById("toc");
    const reader = document.getElementById("reader");
    if (!toc || !reader) return;
    const html = document.documentElement;
    const book = toc.dataset.book ?? "";
    const q = <T extends Element>(sel: string, root: ParentNode = toc) => root.querySelector<T>(sel);
    const scroller = q<HTMLElement>("[data-toc-scroll]")!;
    const track = q<HTMLElement>(".toc-track")!;
    const marker = q<HTMLElement>(".toc-marker")!;
    const bar = q<HTMLElement>(".toc-progress");
    const filter = q<HTMLInputElement>("[data-toc-filter]");
    const empty = q<HTMLElement>("[data-toc-empty]")!;
    const pill = document.querySelector<HTMLButtonElement>("[data-toc-pill]");
    const ring = pill?.querySelector<SVGCircleElement>("[data-ring]") ?? null;
    const backdrop = document.querySelector<HTMLElement>("[data-toc-backdrop]");
    const summary = document.querySelector<HTMLAnchorElement>("[data-toc-summary]");
    const links = Array.from(toc.querySelectorAll<HTMLAnchorElement>("a[data-toc-link]"));
    const bySlug = new Map(links.map((a) => [a.dataset.slug!, a]));
    const order = links.map((a) => a.dataset.slug!);
    const wide = matchMedia("(min-width: 1024px)");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const ac = new AbortController();
    const on = { signal: ac.signal };
    const num = (n: number) => (digitSet ? String(n).replace(/[0-9]/g, (c) => digitSet[Number(c)]) : String(n));
    html.classList.add("toc-ready");

    // ── The sticky header's height drives the rail's top, the reading line and scroll margins ──
    const header = document.querySelector<HTMLElement>("body > header");
    let headerH = header?.offsetHeight ?? 60;
    const setHeader = () => {
      headerH = header?.offsetHeight ?? 60;
      html.style.setProperty("--header-h", `${headerH}px`);
    };
    setHeader();
    const headerObs = header ? new ResizeObserver(setHeader) : null;
    if (header) headerObs!.observe(header);

    // ── Read sections (localStorage, nothing leaves the device) ──
    const readKey = `read:${book}`;
    let read = new Set<string>();
    try {
      read = new Set(JSON.parse(localStorage.getItem(readKey) || "[]"));
    } catch { /* private mode */ }
    const showRead = () => links.forEach((a) => a.toggleAttribute("data-read", read.has(a.dataset.slug!)));
    function remember(slug: string, chunk: HTMLElement | null) {
      try {
        read.add(slug);
        localStorage.setItem(readKey, JSON.stringify([...read]));
        const label = bySlug.get(slug)?.querySelector("[data-label]")?.textContent ?? "";
        if (chunk?.dataset.href) localStorage.setItem(`last:${book}:${html.lang}`, JSON.stringify({ href: chunk.dataset.href, label, at: Date.now() }));
      } catch { /* private mode */ }
    }

    // ── Targets: the page's sections on screen, in document order ──
    let targets: { slug: string; el: HTMLElement }[] = [];
    function collect() {
      const seen = new Set<string>();
      targets = [];
      reader!.querySelectorAll<HTMLElement>("[data-chunk][data-slug], [id]").forEach((el) => {
        const slug = el.hasAttribute("data-chunk") ? el.dataset.slug! : el.id;
        if (bySlug.has(slug) && !seen.has(slug)) {
          seen.add(slug);
          targets.push({ slug, el });
        }
      });
    }
    const first = reader.querySelector<HTMLElement>("[data-chunk]");
    if (first && !first.dataset.title) first.dataset.title = document.title;

    // ── Active row ──
    let active = toc.dataset.current ?? "";
    let filtering = false;

    function branchOf(slug: string) {
      const a = bySlug.get(slug);
      return a?.dataset.level === "2" ? a.dataset.parent! : slug;
    }
    function setOpen() {
      const branch = branchOf(active);
      toc!.querySelectorAll<HTMLLIElement>("li[data-toc-item]").forEach((li) => {
        const own = li.querySelector<HTMLAnchorElement>(":scope > a")!.dataset.slug!;
        li.toggleAttribute("data-branch", own === branch);
        const kids = li.querySelector<HTMLElement>(":scope > .toc-kids");
        if (!kids) return;
        const open = filtering ? li.hasAttribute("data-kid-match") : own === branch;
        li.toggleAttribute("data-open", open);
        kids.inert = !open;
      });
    }
    function placeMarker() {
      const a = bySlug.get(active);
      if (!a || a.closest("[hidden]") || a.closest("[inert]") || !a.getClientRects().length) {
        marker.style.opacity = "0";
        return;
      }
      const top = a.getBoundingClientRect().top - track.getBoundingClientRect().top;
      marker.style.transform = `translateY(${top}px)`;
      marker.style.height = `${a.offsetHeight}px`;
      marker.style.opacity = "1";
    }
    /** Scroll only the list's own box so the active row shows; never the page. */
    function keepVisible(center = false) {
      const a = bySlug.get(active);
      if (!a || !a.getClientRects().length) return;
      const box = scroller.getBoundingClientRect();
      const r = a.getBoundingClientRect();
      if (center) scroller.scrollTop += r.top - box.top - (box.height - r.height) / 3;
      else if (r.top < box.top + 8) scroller.scrollTop -= box.top + 8 - r.top;
      else if (r.bottom > box.bottom - 8) scroller.scrollTop += r.bottom - (box.bottom - 8);
    }
    function showNow() {
      const label = bySlug.get(active)?.querySelector("[data-label]");
      document.querySelectorAll<HTMLElement>("[data-toc-now]").forEach((el) => {
        el.replaceChildren(...(label ? [label.cloneNode(true)] : []));
      });
    }
    function setActive(slug: string, force = false) {
      if (!bySlug.has(slug) || (slug === active && !force)) return;
      const before = active;
      active = slug;
      links.forEach((a) => (a.dataset.slug === slug ? a.setAttribute("aria-current", "location") : a.removeAttribute("aria-current")));
      if (branchOf(before) !== branchOf(slug) || force) setOpen();
      showNow();
      placeMarker();
      keepVisible();
      // The level 2 opening below an entry moves the rows: place the marker again when it settles.
      window.setTimeout(() => {
        placeMarker();
        keepVisible();
      }, 260);
      // Address bar and tab title follow the section (page) the target is in.
      const chunk = targets.find((t) => t.slug === slug)?.el.closest<HTMLElement>("[data-chunk]") ?? null;
      if (chunk?.dataset.href && chunk.dataset.href !== location.pathname) history.replaceState(history.state, "", chunk.dataset.href);
      if (chunk?.dataset.title) document.title = chunk.dataset.title;
      remember(slug, chunk);
      if (before) bySlug.get(before)?.setAttribute("data-read", "");
    }

    // ── Scroll: active section, progress, pill ──
    let frame = 0;
    let lockUntil = 0;
    let anchorY = scrollY;
    let pillShown = false;
    const line = () => headerH + 80;
    function tick() {
      frame = 0;
      const y = scrollY;
      const doc = document.documentElement;
      const atBottom = y + innerHeight >= doc.scrollHeight - 4;
      if (performance.now() > lockUntil && targets.length) {
        const slug = pickActive(targets.map((t) => ({ slug: t.slug, top: t.el.getBoundingClientRect().top })), line(), atBottom, innerHeight);
        if (slug) setActive(slug);
      }
      // Progress through the book (or part): rows before the active one, plus how far into it.
      const i = order.indexOf(active);
      const t = targets.find((x) => x.slug === active);
      let within = 0;
      if (t) {
        const r = t.el.getBoundingClientRect();
        within = Math.min(1, Math.max(0, (line() - r.top) / Math.max(r.height, 1)));
      }
      const p = order.length ? Math.min(1, Math.max(0, (Math.max(i, 0) + within) / order.length)) : 0;
      const pct = Math.round(p * 100);
      if (bar) {
        bar.style.setProperty("--p", String(p));
        bar.setAttribute("aria-valuenow", String(pct));
        bar.setAttribute("aria-label", labels.progress.replace("{n}", num(pct)));
      }
      if (ring) ring.style.strokeDashoffset = String(100 - pct);
      if (pill) {
        // Shown once the summary row has left the screen; hidden while scrolling down (reading),
        // shown again on scrolling up or near the end. Not while a jump is under way.
        const past = summary ? summary.getBoundingClientRect().bottom < headerH : y > 400;
        const nearEnd = doc.scrollHeight - (y + innerHeight) < 160;
        if (performance.now() > lockUntil) {
          if (y - anchorY > 12) {
            pillShown = false;
            anchorY = y;
          } else if (anchorY - y > 12) {
            pillShown = true;
            anchorY = y;
          }
        }
        const show = !wide.matches && !sheetOpen && past && (pillShown || nearEnd);
        if (show !== pill.hasAttribute("data-show")) pill.toggleAttribute("data-show", show);
        pill.setAttribute("aria-label", `${labels.open} · ${labels.progress.replace("{n}", num(pct))}`);
      }
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };
    addEventListener("scroll", onScroll, { passive: true, signal: ac.signal });
    addEventListener("resize", () => {
      onScroll();
      placeMarker();
    }, { passive: true, signal: ac.signal });

    // ── Jumping ──
    function arrive(el: HTMLElement) {
      const heading = el.matches("h1, h2, h3") ? el : el.querySelector<HTMLElement>("h1, h2, h3") ?? el;
      if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
      if (reduce.matches) return;
      heading.classList.remove("toc-arrive");
      void heading.offsetWidth; // restart the animation
      heading.classList.add("toc-arrive");
      window.setTimeout(() => heading.classList.remove("toc-arrive"), 1300);
    }
    function jump(slug: string): boolean {
      const t = targets.find((x) => x.slug === slug);
      if (!t) return false; // not on the page yet: the link navigates
      if (sheetOpen) closeSheet(false);
      setActive(slug);
      lockUntil = performance.now() + 1200;
      const offset = headerH + 16;
      const go = (behavior: ScrollBehavior) =>
        scrollTo({ top: t.el.getBoundingClientRect().top + scrollY - offset, behavior });
      go(reduce.matches ? "auto" : "smooth");
      // Text off screen is laid out lazily (content-visibility), so the page can move under the
      // target while scrolling: when the scroll ends, correct once if it landed off the mark.
      let done = false;
      const settle = () => {
        if (done) return;
        done = true;
        if (Math.abs(t.el.getBoundingClientRect().top - offset) > 4) go("auto");
        lockUntil = performance.now() + 150;
        arrive(t.el);
        onScroll();
      };
      if ("onscrollend" in window) addEventListener("scrollend", settle, { once: true, signal: ac.signal });
      window.setTimeout(settle, reduce.matches ? 50 : 1100);
      return true;
    }
    toc.addEventListener("click", (e) => {
      const me = e as MouseEvent;
      const a = (e.target as Element).closest<HTMLAnchorElement>("a[data-toc-link]");
      if (!a || me.button !== 0 || me.metaKey || me.ctrlKey || me.shiftKey || me.altKey) return;
      if (jump(a.dataset.slug!)) e.preventDefault();
      else if (sheetOpen) closeSheet(false);
    }, on);

    // ── Soft edges on the list where more rows are hidden ──
    function edges() {
      scroller.toggleAttribute("data-more-up", scroller.scrollTop > 2);
      scroller.toggleAttribute("data-more-down", scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 2);
    }
    scroller.addEventListener("scroll", edges, { passive: true, signal: ac.signal });
    const edgeObs = new ResizeObserver(edges);
    edgeObs.observe(scroller);

    // ── Keyboard inside the list: ↑ ↓ Home End move between visible rows ──
    scroller.addEventListener("keydown", (e) => {
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
      const visible = links.filter((a) => a.getClientRects().length && !a.closest("[inert]") && !a.closest("[hidden]"));
      const i = visible.indexOf(document.activeElement as HTMLAnchorElement);
      const next = e.key === "Home" ? 0 : e.key === "End" ? visible.length - 1
        : Math.min(visible.length - 1, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1)));
      if (visible[next]) {
        e.preventDefault();
        visible[next].focus();
      }
    }, on);

    // ── Filter ──
    const original = new Map<HTMLElement, Node[]>();
    function runFilter() {
      const query = filter?.value ?? "";
      filtering = Boolean(query.trim());
      let any = false;
      let group: HTMLLIElement | null = null;
      let groupHas = false;
      const closeGroup = () => group && (group.hidden = filtering && !groupHas);
      toc!.querySelectorAll<HTMLLIElement>(".toc-list > li").forEach((li) => {
        if (li.classList.contains("toc-group")) {
          closeGroup();
          group = li;
          groupHas = mark(li.querySelector("a")!, query);
          li.hidden = false;
          any ||= groupHas;
          return;
        }
        const own = mark(li.querySelector(":scope > a")!, query);
        let kid = false;
        li.querySelectorAll<HTMLLIElement>(".toc-kids li").forEach((k) => {
          const hit = mark(k.querySelector("a")!, query);
          k.hidden = filtering && !hit;
          kid ||= hit;
        });
        li.toggleAttribute("data-kid-match", filtering && kid);
        li.hidden = filtering && !own && !kid;
        if (!li.hidden) groupHas = true;
        any ||= own || kid;
      });
      closeGroup();
      empty.hidden = !filtering || any;
      setOpen();
      placeMarker();
      // Matches read from the top of the list; without a filter, back to the row being read.
      if (filtering) scroller.scrollTop = 0;
      else keepVisible(true);
      edges();
      window.setTimeout(() => {
        placeMarker();
        if (filtering) scroller.scrollTop = 0;
        else keepVisible(true);
        edges();
      }, 260);
    }
    /** Highlights the matched part of a row's label; restores the label when the filter is empty. */
    function mark(a: HTMLAnchorElement, query: string): boolean {
      const label = a.querySelector<HTMLElement>("[data-label]");
      if (!label) return false;
      if (!original.has(label)) original.set(label, Array.from(label.childNodes).map((n) => n.cloneNode(true)));
      const text = original.get(label)!.map((n) => n.textContent).join("");
      const range = filtering ? matchRange(text, query) : null;
      if (!range) {
        label.replaceChildren(...original.get(label)!.map((n) => n.cloneNode(true)));
        return !filtering;
      }
      const hit = document.createElement("mark");
      hit.textContent = text.slice(range[0], range[1]);
      label.replaceChildren(text.slice(0, range[0]), hit, text.slice(range[1]));
      return true;
    }
    filter?.addEventListener("input", runFilter, on);
    filter?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") filter.blur(); // closes the phone keyboard
      if (e.key === "Escape" && filter.value) {
        e.stopPropagation();
        filter.value = "";
        runFilter();
      }
    }, on);
    q<HTMLButtonElement>("[data-toc-clear]")?.addEventListener("click", () => {
      filter!.value = "";
      runFilter();
      filter!.focus();
    }, on);

    // ── Bottom sheet (below 1024px) ──
    let sheetOpen = false;
    let opener: HTMLElement | null = null;
    function openSheet(from: HTMLElement) {
      if (wide.matches || sheetOpen) return;
      sheetOpen = true;
      opener = from;
      toc!.setAttribute("role", "dialog");
      toc!.setAttribute("aria-modal", "true");
      toc!.toggleAttribute("data-open", true);
      if (backdrop) backdrop.hidden = false;
      requestAnimationFrame(() => backdrop?.toggleAttribute("data-show", true));
      html.classList.add("toc-lock");
      summary?.setAttribute("aria-expanded", "true");
      pill?.toggleAttribute("data-show", false);
      placeMarker();
      keepVisible(true);
      (bySlug.get(active) ?? q<HTMLElement>("[data-toc-close]"))?.focus({ preventScroll: true });
    }
    function closeSheet(returnFocus = true) {
      if (!sheetOpen) return;
      sheetOpen = false;
      toc!.removeAttribute("role");
      toc!.removeAttribute("aria-modal");
      toc!.removeAttribute("data-open");
      toc!.style.transform = "";
      backdrop?.removeAttribute("data-show");
      window.setTimeout(() => !sheetOpen && backdrop && (backdrop.hidden = true), 250);
      html.classList.remove("toc-lock");
      summary?.setAttribute("aria-expanded", "false");
      if (returnFocus) opener?.focus({ preventScroll: true });
    }
    if (summary) {
      summary.setAttribute("role", "button");
      summary.setAttribute("aria-expanded", "false");
      summary.addEventListener("click", (e) => {
        if (wide.matches) return;
        e.preventDefault();
        openSheet(summary);
      }, on);
    }
    if (pill) {
      pill.hidden = false;
      pill.addEventListener("click", () => openSheet(pill), on);
    }
    backdrop?.addEventListener("click", () => closeSheet(), on);
    q<HTMLButtonElement>("[data-toc-close]")?.addEventListener("click", () => closeSheet(), on);
    toc.querySelectorAll<HTMLButtonElement>("[data-toc-step]").forEach((b) =>
      b.addEventListener("click", () => {
        const next = order[order.indexOf(active) + Number(b.dataset.tocStep)];
        if (next && !jump(next)) location.href = bySlug.get(next)!.href;
      }, on));
    toc.querySelectorAll<HTMLButtonElement>("[data-toc-tab]").forEach((b) =>
      b.addEventListener("click", () => {
        toc!.dataset.tab = b.dataset.tocTab;
        toc!.querySelectorAll("[data-toc-tab]").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
        placeMarker();
        keepVisible(true);
      }, on));
    document.addEventListener("keydown", (e) => {
      if (!sheetOpen) return;
      if (e.key === "Escape") {
        e.preventDefault();
        closeSheet();
      } else if (e.key === "Tab") {
        // Focus stays inside the open sheet.
        const f = Array.from(toc!.querySelectorAll<HTMLElement>("a[href], button, input"))
          .filter((el) => el.getClientRects().length && !el.closest("[inert]") && !el.closest("[hidden]"));
        const i = f.indexOf(document.activeElement as HTMLElement);
        if (e.shiftKey && i <= 0) {
          e.preventDefault();
          f.at(-1)?.focus();
        } else if (!e.shiftKey && i === f.length - 1) {
          e.preventDefault();
          f[0]?.focus();
        }
      }
    }, on);
    wide.addEventListener("change", () => {
      closeSheet(false);
      placeMarker();
      keepVisible(true);
      onScroll();
    }, on);

    // Swipe down on the sheet's bar to close: follows the finger, closes past 30% or on a flick.
    const sheetBar = q<HTMLElement>(".toc-bar");
    let drag: { y: number; t: number; id: number } | null = null;
    sheetBar?.addEventListener("pointerdown", (e) => {
      if (!sheetOpen || (e.target as Element).closest("button")) return;
      drag = { y: e.clientY, t: performance.now(), id: e.pointerId };
      sheetBar.setPointerCapture(e.pointerId);
      toc.style.transition = "none";
    }, on);
    sheetBar?.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      toc.style.transform = `translateY(${Math.max(0, e.clientY - drag.y)}px)`;
    }, on);
    const endDrag = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dy = Math.max(0, e.clientY - drag.y);
      const speed = dy / Math.max(1, performance.now() - drag.t);
      drag = null;
      toc.style.transition = "";
      if (dy > toc.offsetHeight * 0.3 || (speed > 0.5 && dy > 20)) closeSheet();
      else toc.style.transform = "";
    };
    sheetBar?.addEventListener("pointerup", endDrag, on);
    sheetBar?.addEventListener("pointercancel", endDrag, on);

    // ── Continuous reading appends sections (components/ContinuousReader.tsx) ──
    document.addEventListener("reader:appended", () => {
      collect();
      onScroll();
    }, on);

    // ── Start ──
    collect();
    showRead();
    setActive(active, true);
    keepVisible(true);
    tick();
    // Fonts change line heights (Nastaliq is tall): measure again once they are in.
    document.fonts?.ready.then(() => {
      if (ac.signal.aborted) return;
      if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ block: "start" });
      placeMarker();
      keepVisible(true);
      onScroll();
    });

    return () => {
      ac.abort();
      headerObs?.disconnect();
      edgeObs.disconnect();
      cancelAnimationFrame(frame);
      closeSheet(false);
      html.classList.remove("toc-ready");
    };
  }, [labels, digitSet]);

  return null;
}
