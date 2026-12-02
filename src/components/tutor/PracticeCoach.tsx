"use client";
import { submitQuestionOnEnter } from "./submit-question";

import { useEffect, useRef, useState } from "react";
import { AiError, repairModel, saveAiConfig, streamChat, type AiConfig } from "@/lib/ai";
import { questionHintPrompt, TUTOR_SYSTEM } from "@/lib/ai-prompts";
import { useAiConfig } from "@/lib/use-ai-config";
import type { Question } from "@/lib/types";
import { Tutor, useTutorConnection } from "../Tutor";
import { Owl } from "../Owl";
import { IX } from "../icons";

type Turn = { work: string; hint: string };

export function PracticeCoach({ q, close, onWork }: {
  q: Omit<Question, "answer" | "explanation">;
  close: () => void;
  onWork: (work: string) => void;
}) {
  const cfg = useAiConfig();
  const { mode, key, plan, refreshPlan } = useTutorConnection();
  const ready = mode === "provider" ? !!cfg : mode === "plan" ? plan === "connected" : !!key;
  const [turns, setTurns] = useState<Turn[]>([]);
  const [work, setWork] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const conversation = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (conversation.current) conversation.current.scrollTop = conversation.current.scrollHeight;
  }, [turns]);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  async function ask() {
    if (!ready || pending.current) return;
    const studentWork = work.trim();
    const previous = turns.slice(-2).map(t => JSON.stringify(t)).join("\n").slice(-2500);
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    try {
      let hint = "";
      if (mode === "provider" && cfg) {
        const messages = [{ role: "user" as const, content: questionHintPrompt(q, studentWork, previous) }];
        const run = (config: AiConfig) => streamChat(config, { system: TUTOR_SYSTEM, messages,
          signal: controller.signal, maxTokens: 300, onText: chunk => { hint += chunk; } });
        try { await run(cfg); } catch (e) {
          if (!(e instanceof AiError) || e.kind !== "model" || controller.signal.aborted) throw e;
          const fixed = await repairModel(cfg);
          if (!fixed || controller.signal.aborted) throw e;
          saveAiConfig(fixed);
          hint = "";
          await run(fixed);
        }
      } else {
        const response = await fetch("/api/study/tutor", {
          method: "POST", headers: { "Content-Type": "application/json" }, signal: controller.signal,
          body: JSON.stringify({ item: q.id, task: "hint", mode, key: mode === "key" ? key : undefined,
            followup: studentWork, previous }),
        });
        const data = await response.json();
        if (response.status === 401 && mode === "plan") void refreshPlan();
        if (!response.ok) throw new Error(data.error || "Could not get a hint.");
        hint = data.explanation;
      }
      if (!hint.trim()) throw new Error("The tutor returned an empty hint. Try again.");
      if (controller.signal.aborted) return;
      setTurns(t => [...t, { work: studentWork, hint }]);
      if (studentWork) onWork(studentWork);
      setWork("");
    } catch (e) {
      if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Could not reach the tutor. Try again.");
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <aside className="desk-coach" aria-label="Practice tutor" onKeyDown={e => e.stopPropagation()}>
    <header><Owl size={32} /><h2>Practice tutor</h2><button type="button" aria-label="Close tutor" onClick={close}><IX /></button></header>
    <p>{q.section === "math" ? "Where are you stuck? Show me a line of your work." : "Which part is tricky? Tell me what you think the passage is saying."}</p>
    {ready ? <>
      <ol ref={conversation} aria-live="polite">{turns.map((t, i) => <li key={i}>
        {t.work && <p className="desk-work"><b>You</b>{t.work}</p>}
        <p><b>Tutor</b>{t.hint}</p>
      </li>)}</ol>
      <form onSubmit={e => { e.preventDefault(); void ask(); }}>
        <label htmlFor="coach-work">Your question or next step</label>
        <textarea onKeyDown={submitQuestionOnEnter} aria-describedby="coach-keys" id="coach-work" rows={2} maxLength={500} value={work} readOnly={busy} onChange={e => setWork(e.target.value)} />
        <small id="coach-keys">Enter to ask · Shift+Enter for a new line</small>
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="desk-ask" disabled={busy}>{busy ? "Thinking…" : error ? "Try again" : work.trim() ? "Ask tutor" : turns.length ? "Give me another hint" : "Give me a hint"}</button>
      </form>
      <Tutor item={q.id} setupOnly />
    </> : <Tutor item={q.id} setupOnly expanded />}
  </aside>;
}
