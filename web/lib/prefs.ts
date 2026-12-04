import { useSyncExternalStore } from "react";

/**
 * Reader preferences (theme, size, translation, original) live on <html data-*> — set before first
 * paint by the inline script in app/[lang]/layout.tsx — and in localStorage. Components read them
 * with usePref (no state copied in an effect) and change them with writePref.
 */
const EVENT = "ibr:prefs";

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

export function writePref(name: string, value: string) {
  document.documentElement.dataset[name] = value;
  try {
    localStorage.setItem(name, value);
  } catch {
    /* private mode: the choice lasts for this page only */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function usePref(name: string, fallback: string): string {
  return useSyncExternalStore(
    subscribe,
    () => document.documentElement.dataset[name] ?? fallback,
    () => fallback,
  );
}
