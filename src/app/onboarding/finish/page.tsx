"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { STORAGE_KEY } from "@/lib/onboarding";
import { Owl } from "@/components/Owl";
import { Button } from "@/components/ui";

/** Landing spot after signup/login from a guest onboarding: saves the stored answers, then opens the dashboard. */
export default function Finish() {
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      let body: unknown = { skip: true };
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) body = JSON.parse(raw);
      } catch {}
      try {
        const r = await fetch("/api/onboarding", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: controller.signal });
        if (controller.signal.aborted) return;
        if (r.status === 401) return router.replace("/login?next=/onboarding/finish");
        if (!r.ok) throw new Error();
        try { localStorage.removeItem(STORAGE_KEY); } catch {}
        router.replace("/dashboard");
        router.refresh();
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    })();
    return () => controller.abort();
  }, [attempt, router]);
  return (
    <div className="grid min-h-dvh place-items-center">
      <div className="px-5 text-center">
        {error ? <>
          <p role="alert" className="mb-4 text-bad">Could not save your plan. Try again.</p>
          <Button onClick={() => { setError(false); setAttempt((count) => count + 1); }}>Try again</Button>
        </> : <>
          <Owl size={96} mood="loading" title="Saving your plan" />
          <p className="mt-4 text-sm text-muted">Saving your plan…</p>
        </>}
      </div>
    </div>
  );
}
