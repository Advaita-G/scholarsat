"use client";

import { useEffect, useRef, useState } from "react";
import { btn } from "./ui";

/**
 * Shares a link or text: the phone's share sheet where there is one, otherwise it copies to the clipboard.
 * `path` is turned into a full link on the visitor's own site, so it works on any domain.
 */
export function ShareButton({ path, text, title, label = "Share", variant = "secondary", size = "sm" }: {
  path?: string; text?: string; title: string; label?: string; variant?: "secondary" | "ghost"; size?: "sm" | "md";
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function share() {
    const url = path ? new URL(path, window.location.origin).toString() : undefined;
    const body = [text, url].filter(Boolean).join(" ");
    try {
      if (navigator.share && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
        await navigator.share({ title, text, url });
        return;
      }
      await navigator.clipboard.writeText(body);
      setState("copied");
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return; // closed the share sheet
      setState("failed");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 2500);
  }

  return (
    <button type="button" onClick={share} className={btn(variant, size)} aria-live="polite">
      {state === "copied" ? "Link copied" : state === "failed" ? "Couldn't copy" : label}
    </button>
  );
}
