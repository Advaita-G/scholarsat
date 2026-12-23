"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, btn } from "./ui";

async function call(body: Record<string, string>) {
  const r = await fetch("/api/squads", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Something went wrong. Try again.");
  return d as { code?: string };
}

export function SquadForms() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<{ code?: string }>) {
    setBusy(true); setError("");
    try { const d = await fn(); if (d.code) router.push(`/squads/${d.code}`); }
    catch (e) { setError(e instanceof Error ? e.message : "Something went wrong."); }
    finally { setBusy(false); }
  }

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <form onSubmit={(e) => { e.preventDefault(); void run(() => call({ action: "create", name })); }} className="grid content-start gap-3">
        <label className="grid gap-1.5 text-sm"><span className="font-medium">Start a squad</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required placeholder="Friday study crew" className="rounded-lg border border-line-strong bg-bg px-3 py-2.5" /></label>
        <Button type="submit" disabled={busy}>Create squad</Button>
      </form>
      <form onSubmit={(e) => { e.preventDefault(); void run(() => call({ action: "join", code })); }} className="grid content-start gap-3">
        <label className="grid gap-1.5 text-sm"><span className="font-medium">Join with a code</span>
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} required placeholder="ABC234" className="rounded-lg border border-line-strong bg-bg px-3 py-2.5 font-mono tracking-widest" /></label>
        <Button type="submit" variant="secondary" disabled={busy}>Join squad</Button>
      </form>
      {error && <p role="alert" className="text-sm text-bad sm:col-span-2">{error}</p>}
    </div>
  );
}

export function JoinSquadButton({ code }: { code: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  return (
    <div className="grid justify-items-start gap-2">
      <button className={btn("primary", "md")} onClick={async () => { try { await call({ action: "join", code }); router.refresh(); } catch (e) { setError(e instanceof Error ? e.message : "Could not join."); } }}>Join this squad</button>
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
    </div>
  );
}

export function LeaveSquadButton({ code }: { code: string }) {
  const router = useRouter();
  return (
    <button className={btn("ghost", "sm")} onClick={async () => { if (!confirm("Leave this squad?")) return; try { await call({ action: "leave", code }); router.push("/together"); router.refresh(); } catch {} }}>Leave squad</button>
  );
}
