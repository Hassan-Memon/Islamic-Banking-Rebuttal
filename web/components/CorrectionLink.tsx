"use client";

import { useState } from "react";
import { SITE } from "@/lib/site";

type Labels = { open: string; what: string; contact: string; send: string; sending: string; close: string; thanks: string; error: string };

/** "تصحیح بھیجیں" — the only part of a reader page that talks to the backend (it may take a few seconds to wake). */
export function CorrectionLink({ book, section, lang, labels }: { book: string; section: string; lang: string; labels: Labels }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function submit(form: FormData) {
    setState("sending");
    try {
      const res = await fetch(`${SITE.apiPublicUrl}/corrections`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          book_slug: book, section_slug: section,
          message: `[${lang}] ${form.get("message")}`, contact: form.get("contact") ?? "", website: form.get("website") ?? "",
        }),
      });
      setState(res.ok ? "sent" : "error");
    } catch {
      setState("error");
    }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-sm text-muted underline-offset-4 hover:text-accent hover:underline">
        {labels.open}
      </button>
    );
  }
  if (state === "sent") return <p className="text-sm text-accent">{labels.thanks}</p>;

  return (
    <form action={submit} className="mt-2 w-full space-y-2 rounded-lg border border-rule p-3 text-sm">
      <label className="block">
        <span className="text-muted">{labels.what}</span>
        <textarea name="message" required rows={3} className="mt-1 w-full rounded border border-rule bg-paper p-2" />
      </label>
      <label className="block">
        <span className="text-muted">{labels.contact}</span>
        <input name="contact" className="mt-1 w-full rounded border border-rule bg-paper p-2" dir="ltr" />
      </label>
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      <div className="flex gap-2">
        <button type="submit" disabled={state === "sending"} className="rounded bg-accent px-4 leading-8 text-paper disabled:opacity-60">
          {state === "sending" ? labels.sending : labels.send}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="px-2 text-muted">{labels.close}</button>
      </div>
      {state === "error" && <p className="text-red-700">{labels.error}</p>}
    </form>
  );
}
