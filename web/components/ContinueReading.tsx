"use client";

import { useEffect, useState } from "react";

/**
 * "Continue where you left off" on a book page: the section last read in this language, as the
 * side index stored it (components/SideIndexClient.tsx, localStorage only). Nothing before that.
 */
export function ContinueReading({ book, lang, label }: { book: string; lang: string; label: string }) {
  const [last, setLast] = useState<{ href: string; label: string } | null>(null);
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(`last:${book}:${lang}`) || "null");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after hydration
      if (v && typeof v.href === "string" && v.href.startsWith("/")) setLast(v);
    } catch { /* private mode */ }
  }, [book, lang]);
  if (!last) return null;
  return (
    <a href={last.href} className="rounded-lg border border-accent px-5 leading-10 text-accent hover:bg-accent-soft">
      {label}{last.label && <span className="text-ink-soft">: {last.label}</span>}
    </a>
  );
}
