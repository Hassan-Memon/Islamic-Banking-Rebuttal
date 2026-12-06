"use client";

import { useEffect } from "react";

/**
 * Learner progress for primer books, in localStorage only (nothing leaves the device).
 * <MarkRead> records a section as read; <ShowProgress> sets data-done on every element whose
 * data-step lists only read sections. Server-rendered HTML is unchanged until this runs.
 */
const key = (book: string) => `read:${book}`;

function readSet(book: string): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(key(book)) || "[]"));
  } catch {
    return new Set();
  }
}

export function MarkRead({ book, slugs }: { book: string; slugs: string[] }) {
  useEffect(() => {
    const read = readSet(book);
    slugs.forEach((s) => read.add(s));
    try {
      localStorage.setItem(key(book), JSON.stringify([...read]));
    } catch {
      /* private mode */
    }
  }, [book, slugs]);
  return null;
}

export function ShowProgress({ book }: { book: string }) {
  useEffect(() => {
    const read = readSet(book);
    document.querySelectorAll<HTMLElement>("[data-step]").forEach((el) => {
      const slugs = (el.dataset.step || "").split(" ").filter(Boolean);
      if (slugs.length && slugs.every((s) => read.has(s))) el.dataset.done = "";
    });
  }, [book]);
  return null;
}
