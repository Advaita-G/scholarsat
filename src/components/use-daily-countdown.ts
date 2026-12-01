"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export function useDailyCountdown(resetsAt: number) {
  const router = useRouter();
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    let refreshed = false;
    function tick() {
      const remaining = Math.max(0, resetsAt - Date.now());
      setLeft(remaining);
      if (!remaining && !refreshed) {
        refreshed = true;
        router.refresh();
      }
    }
    tick();
    const interval = window.setInterval(tick, 30_000);
    const rollover = window.setTimeout(tick, Math.max(0, resetsAt - Date.now()));
    window.addEventListener("focus", tick);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(rollover);
      window.removeEventListener("focus", tick);
    };
  }, [resetsAt, router]);

  const minutes = left === null ? null : Math.ceil(left / 60_000);
  const countdown = minutes === null ? null : minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  return { countdown, expired: left === 0 };
}
