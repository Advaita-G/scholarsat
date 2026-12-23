"use client";
import { useState } from "react";
import { FEEDBACK_KINDS, MAX_NOTE, type FeedbackKind } from "@/lib/feedback-kinds";
import { btn } from "./ui";

/** "Report a problem": a wrong key, an unclear question or a better explanation. Works signed in or not. */
export function FlagQuestion({ qid }: { qid: string }) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<FeedbackKind>("wrong-answer");
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    setError("");
    try {
      const r = await fetch("/api/feedback", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ questionId: qid, kind, note }) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error || "Could not send. Try again.");
      setState("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send. Try again.");
      setState("idle");
    }
  }

  if (state === "sent") return <p className="text-sm text-muted" role="status">Thanks. Reports like yours keep the bank accurate.</p>;
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="justify-self-start text-sm text-muted underline-offset-2 hover:text-ink hover:underline">Report a problem with this question</button>;
  return (
    <form onSubmit={send} className="grid gap-3 rounded-xl border border-line p-4 text-sm">
      <label className="grid gap-1.5">
        <span className="font-medium">What is wrong?</span>
        <select value={kind} onChange={(e) => setKind(e.target.value as FeedbackKind)} className="rounded-lg border border-line-strong bg-bg px-3 py-2">
          {FEEDBACK_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
        </select>
      </label>
      <label className="grid gap-1.5">
        <span className="font-medium">{kind === "suggest" ? "Your explanation" : "Details (optional)"}</span>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={MAX_NOTE} rows={3} className="rounded-lg border border-line-strong bg-bg px-3 py-2" placeholder={kind === "wrong-answer" ? "Which answer do you think is right, and why?" : ""} />
      </label>
      {error && <p role="alert" className="text-bad">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={state === "sending"} className={btn("primary", "sm")}>{state === "sending" ? "Sending…" : "Send report"}</button>
        <button type="button" onClick={() => setOpen(false)} className={btn("ghost", "sm")}>Cancel</button>
      </div>
    </form>
  );
}
