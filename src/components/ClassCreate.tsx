"use client";
import { useEffect, useState } from "react";
import { TAXONOMY } from "@/lib/types";
import { Button, Card } from "./ui";
import { ShareButton } from "./ShareButton";

type Saved = { code: string; title: string; key: string; at: number };
const STORE = "ss_classes";

function readSaved(): Saved[] {
  try { const v = JSON.parse(localStorage.getItem(STORE) || "[]"); return Array.isArray(v) ? v.slice(0, 20) : []; } catch { return []; }
}

/** A teacher picks a skill and a size. They get a student link and a private results link. No accounts. */
export function ClassCreate() {
  const [section, setSection] = useState<"rw" | "math">("rw");
  const [skill, setSkill] = useState("");
  const [count, setCount] = useState(10);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<Saved[]>([]);
  const [made, setMade] = useState<Saved | null>(null);
  useEffect(() => setSaved(readSaved()), []);

  const skills = TAXONOMY[section].flatMap((d) => d.skills);

  async function make(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const r = await fetch("/api/class", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title: title || skill || "Class practice", section, skill: skill || undefined, count }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Could not make the class.");
      const rec: Saved = { code: d.code, title: d.title, key: d.teacherKey, at: Date.now() };
      const next = [rec, ...readSaved()].slice(0, 20);
      try { localStorage.setItem(STORE, JSON.stringify(next)); } catch {}
      setSaved(next); setMade(rec);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not make the class.");
    } finally { setBusy(false); }
  }

  const resultsPath = (c: Saved) => `/class/${c.code}/results?key=${c.key}`;

  return (
    <div className="grid gap-6">
      {made && (
        <Card className="border-ok">
          <h2 className="text-[17px] font-medium">Class ready: {made.title}</h2>
          <p className="mt-1 text-sm text-muted">Share the student link. Keep the results link private. It is the only way back to your results, and this browser has saved it.</p>
          <div className="mt-4 grid gap-3 text-sm">
            <div className="flex flex-wrap items-center gap-3"><span className="min-w-28 font-medium">Students</span><code className="rounded bg-surface-2 px-2 py-1">/class/{made.code}</code><ShareButton path={`/class/${made.code}`} title={made.title} label="Copy student link" /></div>
            <div className="flex flex-wrap items-center gap-3"><span className="min-w-28 font-medium">Your results</span><ShareButton path={resultsPath(made)} title="Class results" label="Copy results link" /><a className="text-red hover:underline" href={resultsPath(made)}>Open results</a></div>
          </div>
        </Card>
      )}
      <Card>
        <h2 className="text-[17px] font-medium">Make a class set</h2>
        <form onSubmit={make} className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm"><span className="font-medium">Section</span>
            <select value={section} onChange={(e) => { setSection(e.target.value as "rw" | "math"); setSkill(""); }} className="rounded-lg border border-line-strong bg-bg px-3 py-2">
              <option value="rw">Reading and Writing</option><option value="math">Math</option>
            </select></label>
          <label className="grid gap-1.5 text-sm"><span className="font-medium">Skill</span>
            <select value={skill} onChange={(e) => setSkill(e.target.value)} className="rounded-lg border border-line-strong bg-bg px-3 py-2">
              <option value="">Mixed skills</option>{skills.map((s) => <option key={s}>{s}</option>)}
            </select></label>
          <label className="grid gap-1.5 text-sm"><span className="font-medium">Questions: {count}</span>
            <input type="range" min={3} max={40} value={count} onChange={(e) => setCount(Number(e.target.value))} /></label>
          <label className="grid gap-1.5 text-sm"><span className="font-medium">Title (optional)</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="Period 3 warm-up" className="rounded-lg border border-line-strong bg-bg px-3 py-2" /></label>
          {error && <p role="alert" className="text-sm text-bad sm:col-span-2">{error}</p>}
          <div className="sm:col-span-2"><Button type="submit" disabled={busy}>{busy ? "Making…" : "Make class"}</Button></div>
        </form>
      </Card>
      {saved.length > 0 && (
        <Card>
          <h2 className="text-[17px] font-medium">Your classes on this device</h2>
          <ul className="mt-3 grid gap-2 text-sm">
            {saved.map((c) => (
              <li key={c.code} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3.5 py-2.5">
                <span><span className="font-medium">{c.title}</span> <span className="text-muted">· {c.code} · {new Date(c.at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span></span>
                <a className="text-red hover:underline" href={resultsPath(c)}>Results</a>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
