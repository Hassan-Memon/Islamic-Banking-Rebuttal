"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function SearchBox({ action, placeholder, button, initial = "", autoFocus = false }: {
  action: string; placeholder: string; button: string; initial?: string; autoFocus?: boolean;
}) {
  const router = useRouter();
  const [q, setQ] = useState(initial);
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (q.trim()) router.push(`${action}?q=${encodeURIComponent(q.trim())}`);
      }}
      className="flex overflow-hidden rounded-xl border border-rule bg-paper shadow-sm focus-within:border-accent"
    >
      <label htmlFor="q" className="sr-only">{button}</label>
      <input
        id="q"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        autoFocus={autoFocus}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent px-4 leading-[3rem] outline-none"
      />
      <button type="submit" className="bg-accent px-6 text-paper hover:opacity-90">{button}</button>
    </form>
  );
}
