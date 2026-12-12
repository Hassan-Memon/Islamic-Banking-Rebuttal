"use client";

import { useState } from "react";

/**
 * Share this page: the phone's own share sheet where there is one (WhatsApp, Telegram…), else copy.
 * What is shared is the author's heading, the book and page, and the link: never a ruling of ours.
 */
export function ShareButton({ text, url, labels }: { text: string; url: string; labels: { share: string; copied: string; print: string } }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const link = new URL(url, location.origin).href;
    if (navigator.share) {
      try {
        await navigator.share({ text, url: link });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return; // the reader closed the sheet
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${link}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      prompt(labels.share, link);
    }
  }

  const btn = "rounded-md border border-rule px-3 text-sm leading-8 hover:border-accent hover:text-accent";
  return (
    <>
      <button type="button" onClick={share} className={btn} aria-live="polite">
        {copied ? labels.copied : labels.share}
      </button>
      <button type="button" onClick={() => print()} className={`${btn} hidden md:inline-block`}>{labels.print}</button>
    </>
  );
}
