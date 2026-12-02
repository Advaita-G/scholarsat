"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { useAiConfig } from "@/lib/use-ai-config";
import { TUTOR_SYSTEM } from "@/lib/ai-prompts";
import { AiAsk } from "./AiAsk";
import { AiConnect } from "./AiConnect";
import { IArrowR, IChevD, ISparkle } from "./icons";
import "./study-connection.css";

type Mode = "key" | "provider" | "plan";
type PlanStatus = "checking" | "connected" | "disconnected" | "error";

const Credentials = createContext<{
  mode: Mode;
  setMode: (mode: Mode) => void;
  key: string;
  setKey: (key: string) => void;
  planOrigin: string | null;
  plan: PlanStatus;
  refreshPlan: () => Promise<void>;
} | null>(null);

export function useTutorConnection() { return useContext(Credentials)!; }

export function TutorSession({ children, planOrigin }: { children: ReactNode; planOrigin: string | null }) {
  const config = useAiConfig();
  const hasTutor = ["/tutor", "/practice/play", "/vocab"].includes(usePathname());
  const [preference, updateMode] = useState<Mode | null>(null);
  const [key, setKey] = useState("");
  const [plan, setPlan] = useState<PlanStatus>("checking");
  const planRequest = useRef<AbortController | null>(null);
  const mode = preference ?? (config ? "provider" : planOrigin ? "plan" : "key");

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("ss_tutor_mode");
      if (saved === "key" || saved === "provider" || (saved === "plan" && planOrigin)) updateMode(saved);
    } catch { /* Tab state still works. */ }
  }, [planOrigin]);

  const setMode = useCallback((value: Mode) => {
    if (value === "plan" && !planOrigin) return;
    updateMode(value);
    try { sessionStorage.setItem("ss_tutor_mode", value); } catch { /* Tab state still works. */ }
  }, [planOrigin]);

  const refreshPlan = useCallback(async () => {
    if (!planOrigin) return;
    planRequest.current?.abort();
    const request = new AbortController();
    planRequest.current = request;
    try {
      const response = await fetch("/api/study/connect", { cache: "no-store", signal: request.signal });
      if (!response.ok) throw new Error();
      const { connected } = await response.json();
      if (!request.signal.aborted) setPlan(connected ? "connected" : "disconnected");
    } catch {
      if (!request.signal.aborted) setPlan("error");
    }
  }, [planOrigin]);

  useEffect(() => {
    if (mode !== "plan" || !hasTutor) return;
    void refreshPlan();
    window.addEventListener("focus", refreshPlan);
    return () => {
      window.removeEventListener("focus", refreshPlan);
      planRequest.current?.abort();
    };
  }, [mode, hasTutor, refreshPlan]);

  return <Credentials.Provider value={{ mode, setMode, key, setKey, planOrigin, plan, refreshPlan }}>{children}</Credentials.Provider>;
}

export function Tutor({ item, hint = false, expanded = false, providerPrompt, setupOnly = false }: {
  item: string;
  hint?: boolean;
  expanded?: boolean;
  providerPrompt?: string;
  setupOnly?: boolean;
}) {
  const { mode: preferredMode, setMode, key, setKey, planOrigin, plan, refreshPlan } = useTutorConnection();
  const allowProvider = Boolean(providerPrompt || setupOnly);
  const mode = preferredMode === "provider" && !allowProvider ? (planOrigin ? "plan" : "key") : preferredMode;
  const [waiting, setWaiting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<{ text: string; error: boolean } | null>(null);
  const [draftKey, setDraftKey] = useState("");
  const pending = useRef<AbortController | null>(null);
  const connected = plan === "connected";

  useEffect(() => {
    if (!waiting || connected) return;
    const timer = window.setInterval(refreshPlan, 3000);
    const timeout = window.setTimeout(() => setWaiting(false), 120000);
    return () => { clearInterval(timer); clearTimeout(timeout); };
  }, [waiting, connected, refreshPlan]);
  useEffect(() => () => pending.current?.abort(), []);

  async function explain() {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setReply(null);
    try {
      const response = await fetch("/api/study/tutor", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item, task: hint ? "hint" : "explain", mode, key: mode === "key" ? key : undefined }),
      });
      const data = await response.json();
      setReply({ text: response.ok ? data.explanation : data.error, error: !response.ok });
      if (response.status === 401 && mode === "plan") { setWaiting(false); await refreshPlan(); }
    } catch {
      if (!controller.signal.aborted) setReply({ text: "Could not reach the tutor. Try again.", error: true });
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  const askLabel = hint ? "Give me a hint" : "Explain this answer";
  const localTab = typeof window !== "undefined" && planOrigin === window.location.origin;
  return (
    <details className="tutor study-tutor" open={expanded || undefined} onKeyDown={e => e.stopPropagation()}>
      <summary><ISparkle aria-hidden="true" /> {setupOnly ? "Connect an AI service" : expanded ? (hint ? "Get a hint" : "Discuss your answer") : "AI tutor"} <IChevD aria-hidden="true" /></summary>
      <div className="tutor-body">
        <label className="connection-label">
          Connection
          <select aria-label="Connection" className="connection-pick" value={mode} disabled={busy} onChange={e => {
            setMode(e.target.value as Mode);
            setWaiting(false);
            setReply(null);
            setDraftKey("");
          }}>
            {planOrigin && <option value="plan">My ChatGPT plan</option>}
            <option value="key">OpenAI API key</option>
            {allowProvider && <option value="provider">Other provider API key</option>}
          </select>
        </label>

        {mode === "provider" ? (setupOnly ? <AiConnect /> : providerPrompt && <AiAsk label={askLabel} system={TUTOR_SYSTEM} prompt={providerPrompt} />) : (
          <div className="connection-view" key={mode}>
            {mode === "key" && (key ? (
              <div className="connection-foot"><span>Key ready in this tab</span>
                <button type="button" className="connection-link" disabled={busy} onClick={() => { setKey(""); setReply(null); }}>Remove key</button>
              </div>
            ) : (
              <form onSubmit={e => {
                e.preventDefault();
                if (!draftKey.trim()) return;
                setKey(draftKey.trim());
                setDraftKey("");
              }} className="connection-view">
                <p className="connection-note">Enter a personal OpenAI API key to use this tutor. OpenAI API billing applies.</p>
                <label className="connection-key">OpenAI API key
                  <input type="password" autoComplete="off" spellCheck={false} maxLength={2048}
                    value={draftKey} onChange={e => setDraftKey(e.target.value)} />
                </label>
                <button className="tutor-ask" disabled={!draftKey.trim()}>Use this key</button>
              </form>
            ))}

            {mode === "plan" && (connected ? <p className="connection-note" role="status">Connected</p> : (
              <>
                <p className="connection-note" role="status">{plan === "checking" ? "Checking connection…" : plan === "error" ? "Could not check your connection." : waiting ? "Finish signing in in the other tab." : "Connect your ChatGPT plan to use this tutor."}</p>
                {plan === "error" ? <button type="button" className="connection-link" onClick={refreshPlan}>Retry connection check</button> : plan !== "checking" && (localTab ? (
                  <form method="POST" action="/api/study/connect" target="_blank" rel="noopener" onSubmit={() => setWaiting(true)}>
                    <button className="tutor-ask">{waiting ? "Restart sign-in" : "Continue with ChatGPT"} <IArrowR aria-hidden="true" /></button>
                  </form>
                ) : planOrigin && <a className="connection-link" href={planOrigin}>Open the local preview <IArrowR aria-hidden="true" /></a>)}
              </>
            ))}

            {!setupOnly && (mode === "key" && key || mode === "plan" && connected) && (
              <button type="button" className="tutor-ask" disabled={busy} onClick={explain}>
                {busy ? "Getting help…" : reply?.error ? "Try again" : askLabel}
                {!busy && <IArrowR aria-hidden="true" />}
              </button>
            )}

            {mode === "plan" && connected && <button type="button" className="connection-link" disabled={busy} onClick={async () => {
              try {
                const response = await fetch("/api/study/connect", { method: "DELETE" });
                if (!response.ok) throw new Error();
                setWaiting(false);
                await refreshPlan();
                setReply({ text: "ChatGPT disconnected.", error: false });
              } catch { setReply({ text: "Could not disconnect. Try again.", error: true }); }
            }}>Disconnect ChatGPT</button>}
          </div>
        )}
        {reply && <p role={reply.error ? "alert" : "status"} className="connection-answer whitespace-pre-line">{reply.text}</p>}
      </div>
    </details>
  );
}
