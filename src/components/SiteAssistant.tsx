"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AiConnect } from "./AiConnect";
import "./site-assistant.css";
import { Owl } from "./Owl";
import { IArrowR } from "./icons";
import { useAiConfig } from "@/lib/use-ai-config";
import { AiError, PROVIDERS, repairModel, saveAiConfig, streamChat, type AiConfig, type ChatMessage } from "@/lib/ai";
import { assistantSystemPrompt, FALLBACK, matchTopic, recentTurns, SUGGESTIONS, topics, type Facts, type Topic } from "@/lib/site-assistant";

type Msg = { role: "user" | "assistant"; text: string; links?: Topic["links"]; ai?: boolean };

const GREETING: Msg = { role: "assistant", text: "Hi, I'm the ScholarSAT assistant. Ask me what's included, how the tests and review work, or where to start." };

/**
 * A floating assistant for the landing page. It always works for free, by answering from a short guide to the
 * site. If the visitor has connected their own AI account (the same optional setup the tutor uses), it answers
 * open-ended questions with it instead. Nothing is sent anywhere until a visitor connects their own account.
 */
export function SiteAssistant({ facts }: { facts: Facts }) {
  const cfg = useAiConfig();
  const list = useMemo(() => topics(facts), [facts]);
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([GREETING]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [setup, setSetup] = useState(false);
  const [err, setErr] = useState("");
  const abort = useRef<AbortController | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const title = useId();

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => { scroller.current?.scrollTo({ top: scroller.current.scrollHeight }); }, [msgs, setup]);
  useEffect(() => { if (open) field.current?.focus(); }, [open]);

  const close = () => { setOpen(false); launcher.current?.focus(); };
  const [nudge, setNudge] = useState(false);
  const [hop, setHop] = useState(false);
  useEffect(() => {
    let seen = false;
    try { seen = sessionStorage.getItem("sa-nudge") === "1"; } catch { /* storage unavailable */ }
    if (seen) return;
    const id = setTimeout(() => setNudge(true), 6000);
    return () => clearTimeout(id);
  }, []);
  const hideNudge = () => { setNudge(false); try { sessionStorage.setItem("sa-nudge", "1"); } catch { /* ignore */ } };

  async function send(raw: string) {
    const text = raw.trim().slice(0, 500);
    if (!text || busy) return;
    setInput("");
    setErr("");
    const asked: Msg[] = [...msgs, { role: "user", text }];
    if (!cfg) {
      const t = matchTopic(text, list);
      setMsgs([...asked, t ? { role: "assistant", text: t.answer, links: t.links } : { role: "assistant", text: FALLBACK }]);
      if (!t) setSetup(true);
      return;
    }
    setMsgs([...asked, { role: "assistant", text: "", ai: true }]);
    setBusy(true);
    abort.current?.abort();
    const ac = new AbortController();
    abort.current = ac;
    const history: ChatMessage[] = recentTurns(asked.filter((m) => m.text).map((m) => ({ role: m.role, content: m.text })));
    const append = (d: string) => setMsgs((all) => all.map((m, i) => (i === all.length - 1 ? { ...m, text: m.text + d } : m)));
    const attempt = (c: AiConfig) => streamChat(c, { system: assistantSystemPrompt(list), messages: history, signal: ac.signal, onText: append, maxTokens: 400 });
    try {
      try {
        await attempt(cfg);
      } catch (e) {
        if (!(e instanceof AiError) || e.kind !== "model" || ac.signal.aborted) throw e;
        const fixed = await repairModel(cfg);
        if (!fixed || ac.signal.aborted) throw e;
        saveAiConfig(fixed);
        setMsgs((all) => all.map((m, i) => (i === all.length - 1 ? { ...m, text: "" } : m)));
        await attempt(fixed);
      }
    } catch (e) {
      if (!ac.signal.aborted) {
        setErr(e instanceof AiError ? e.message : "Something went wrong. Try again.");
        setMsgs((all) => (all[all.length - 1]?.text ? all : all.slice(0, -1)));
      }
    } finally {
      if (abort.current === ac) setBusy(false);
    }
  }

  return (
    <div className="sa">
      {open && (
        <section role="dialog" aria-labelledby={title} className="sa-panel" onKeyDown={(e) => { if (e.key === "Escape") close(); }}>
          <header className="sa-head">
            <span className="sa-avatar"><Owl size={26} mood={busy ? "loading" : "idle"} /></span>
            <div className="sa-title">
              <h2 id={title}>ScholarSAT assistant</h2>
              <p>{cfg ? `Using your ${PROVIDERS[cfg.provider].label} account` : "Answers from the ScholarSAT guide"}</p>
            </div>
            <button type="button" onClick={close} aria-label="Close assistant" className="sa-x">×</button>
          </header>
          <div ref={scroller} className="sa-scroll" aria-live="polite">
            {msgs.map((m, i) => (
              <div key={i} className={m.role === "user" ? "sa-row sa-row-user" : "sa-row"}>
                <div className={m.role === "user" ? "sa-bubble sa-user" : "sa-bubble sa-bot"}>
                  {m.text || (busy && m.ai ? <span className="sa-dots" aria-label="Thinking"><i /><i /><i /></span> : null)}
                  {m.links && m.links.length > 0 && (
                    <span className="sa-links">
                      {m.links.map((l) => l.href.startsWith("http")
                        ? <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className="sa-link">{l.label} <IArrowR className="sa-ico" /></a>
                        : <Link key={l.href} href={l.href} className="sa-link">{l.label} <IArrowR className="sa-ico" /></Link>)}
                    </span>
                  )}
                </div>
              </div>
            ))}
            {msgs.length === 1 && (
              <div className="sa-chips">
                {SUGGESTIONS.map((s) => <button key={s} type="button" onClick={() => send(s)} className="sa-chip">{s}</button>)}
              </div>
            )}
            {err && <p role="alert" className="sa-err">{err}</p>}
            {cfg === null && setup && (
              <div className="sa-setup">
                <p>Connect your own AI account for open-ended answers. It can be free, it stays in this browser, and it is optional.</p>
                <AiConnect onConnected={() => setSetup(false)} />
              </div>
            )}
          </div>
          <form className="sa-form" onSubmit={(e) => { e.preventDefault(); send(input); }}>
            <label htmlFor={`${title}-in`} className="sa-sr">Ask a question</label>
            <input id={`${title}-in`} ref={field} value={input} onChange={(e) => setInput(e.target.value)} maxLength={500} autoComplete="off" placeholder="Ask about ScholarSAT" />
            <button type="submit" disabled={busy || !input.trim()} aria-label="Send">{busy ? "…" : <IArrowR className="sa-ico-lg" />}</button>
          </form>
          <p className="sa-foot">
            {cfg === null
              ? <button type="button" onClick={() => setSetup((s) => !s)} >{setup ? "Hide AI setup" : "Connect your own AI for open-ended answers"}</button>
              : "AI can be wrong. Check details in the app."}
          </p>
        </section>
      )}
      {nudge && !open && (
        <div className="sa-nudge" role="status">
          <button type="button" className="sa-nudge-btn" onClick={() => { hideNudge(); setOpen(true); }}>Not sure where to start? Ask me.</button>
          <button type="button" className="sa-nudge-x" aria-label="Dismiss" onClick={hideNudge}>×</button>
        </div>
      )}
      <button ref={launcher} type="button" className="sa-launcher" aria-expanded={open} onClick={() => { hideNudge(); setHop(true); setTimeout(() => setHop(false), 700); if (open) close(); else setOpen(true); }}>
        <Owl size={26} mood={hop ? "celebrate" : busy ? "loading" : "idle"} /> <span>{open ? "Close" : "Ask ScholarSAT"}</span>
      </button>
    </div>
  );
}
