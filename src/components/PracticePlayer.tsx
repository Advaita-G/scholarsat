"use client";
import "./practice.css";
import { gsap } from "gsap";
import { PracticeCoach } from "./tutor/PracticeCoach";
import "./study-desk.css";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Difficulty, Question, Section } from "@/lib/types";
import { Choices, Passage, SprInput } from "./QuestionBody";
import { DESMOS_URL, ReferenceSheet, ToolButton } from "./MathTools";
import { Rich } from "./Rich";
import { Owl } from "./Owl";
import { MissReason } from "./MissReason";
import { PaceChip } from "./PaceChip";
import { FlagQuestion } from "./FlagQuestion";
import { setTutorOpen, useTutorOpenFor } from "@/lib/tutor-store";
import { TutorTray } from "./tutor/TutorTray";
import { Button, EmptyState, LinkButton } from "./ui";
import { IArrowL, IArrowR, IBookmark, ICalc, ICheckCircle, IFormula, IList, IStrike, IX, IXCircle } from "./icons";
import { explanationSteps } from "@/lib/explanation-steps";

type PQ = Omit<Question, "answer" | "explanation">;
type Result = { correct: boolean; answer: string; explanation: string; saved: boolean; dist?: Record<string, number> };
type Item = { id: string; difficulty: Difficulty; section?: Section };

/** The practice limit answers 429 with a reason; show it instead of a general error. */
class PracticeLimit extends Error {}
async function throwIfLimited(response: Response) {
  if (response.status !== 429) return;
  const data = await response.json().catch(() => null);
  throw new PracticeLimit(data?.error || "Too many practice requests. Wait a minute and try again.");
}

/** Set when a student is answering inside a teacher's class: answers go to the class and the teacher sees the results. */
export type ClassroomLink = { code: string; studentId: string; nickname: string };

export function PracticePlayer({ items, signedIn, title, backHref = "/practice", timed = false, classroom }: { items: Item[]; signedIn: boolean; title: string; backHref?: string; timed?: boolean; classroom?: ClassroomLink }) {
  const [paced, setPaced] = useState(timed);
  const [spentMs, setSpentMs] = useState(0);
  const [idx, setIdx] = useState(0);
  const [q, setQ] = useState<PQ | null>(null);
  const [bookmarked, setBookmarked] = useState(false);
  const [savingBookmark, setSavingBookmark] = useState(false);
  const [resp, setResp] = useState("");
  const [struck, setStruck] = useState<Set<string>>(new Set());
  const [strikeMode, setStrikeMode] = useState(false);
  const [refOpen, setRefOpen] = useState(false);
  const [listPage, setListPage] = useState(0);
  const pageSize = 24;
  const menu = useRef<HTMLDialogElement>(null);
  const openTutor = useTutorOpenFor();
  const [usedHint, setUsedHint] = useState(false);
  const [studentWork, setStudentWork] = useState("");
  const helpButton = useRef<HTMLButtonElement>(null);
  const coach = useRef<HTMLElement>(null);
  const pointerOpen = useRef(false);
  useEffect(() => {
    const panel = coach.current;
    if (!openTutor || !panel) return;
    panel.focus({ preventScroll: true });
    if (!pointerOpen.current || document.documentElement.classList.contains("reduce-motion")) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tween = gsap.from(panel, { x: 10, duration: .18, ease: "power2.out", clearProps: "transform" });
    return () => { tween.revert(); };
  }, [openTutor]);
  function closeTutor() {
    setTutorOpen(null);
    helpButton.current?.focus({ preventScroll: true });
  }
  const [result, setResult] = useState<Result | null>(null);
  const actions = useRef<HTMLElement>(null);
  // After checking a long question, bring Next into view without moving the page when it is already visible.
  useEffect(() => {
    if (!result) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    actions.current?.scrollIntoView({ block: "nearest", behavior: smooth ? "smooth" : "auto" });
  }, [result]);
  const [outcomes, setOutcomes] = useState<Record<number, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const start = useRef(Date.now());
  const graded = useRef(new Map<string,{result:Result;response:string;elapsed:number}>());
  const activeId = useRef("");
  const [loadError,setLoadError] = useState("");
  const [retry,setRetry] = useState(0);
  const n = items.length;

  const load = useCallback(async (i:number, signal:AbortSignal) => {
    const id = items[i].id;
    activeId.current = id;
    const saved = graded.current.get(id);
    setUsedHint(false); setStudentWork(""); setRefOpen(false);
    setQ(null); setLoadError(""); setBusy(false);
    setResult(saved?.result ?? null); setResp(saved?.response ?? ""); setStruck(new Set());
    try {
      const response = await fetch(`/api/q/${id}`,{signal});
      await throwIfLimited(response);
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (signal.aborted) return;
      setQ(data.question); setBookmarked(data.bookmarked);
      start.current = Date.now() - (saved?.elapsed ?? 0);
      setElapsed(saved?.elapsed ?? 0);
    } catch (e) { if (!signal.aborted) setLoadError(e instanceof PracticeLimit ? e.message : "Could not load this question."); }
  },[items]);

  useEffect(() => {
    const controller = new AbortController();
    if(n) void load(idx,controller.signal);
    return () => { controller.abort(); setTutorOpen(null); };
  },[idx,n,load,retry]);

  useEffect(() => {
    if (result) return;
    const t = setInterval(() => setElapsed(Date.now() - start.current), 1000);
    return () => clearInterval(t);
  }, [q, result]);

  const check = async () => {
    if (!q || !resp || busy || result) return;
    setBusy(true);
    const timeMs = Date.now()-start.current;
    try {
      const request = await fetch(classroom ? `/api/class/${classroom.code}/answer` : "/api/attempt", { method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(classroom ? {id:q.id,response:resp,timeMs,studentId:classroom.studentId,nickname:classroom.nickname} : {id:q.id,response:resp,timeMs}) });
      await throwIfLimited(request);
      if (!request.ok) throw new Error();
      const r:Result = await request.json();
      graded.current.set(q.id,{result:r,response:resp,elapsed:timeMs});
      setOutcomes(o=>({...o,[idx]:r.correct}));
      setSpentMs(s=>s+timeMs);
      if (activeId.current===q.id) { setTutorOpen(null); setResult(r); setElapsed(timeMs); setLoadError(""); }
    } catch (e) { if(activeId.current===q.id) setLoadError(e instanceof PracticeLimit ? e.message : "Could not check this answer. Try again."); }
    finally { if(activeId.current===q.id) setBusy(false); }
  };

  const toggleBookmark = async () => {
    if (!q || savingBookmark) return;
    setSavingBookmark(true);
    try {
      const response = await fetch("/api/bookmark", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: q.id, bookmarked: !bookmarked }),
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (activeId.current === q.id) {
        setBookmarked(data.bookmarked);
        setLoadError("");
      }
    } catch {
      if (activeId.current === q.id) setLoadError("Could not save this change. Try again.");
    } finally {
      setSavingBookmark(false);
    }
  };

  const go = (i: number) => {
    if (i < 0 || i >= n || busy) return;
    setIdx(i);
    setListPage(Math.floor(i / pageSize));
    menu.current?.close();
  };
  const next = () => go(idx + 1);
  const prev = () => go(idx - 1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (busy || menu.current?.open || e.defaultPrevented || (e.target instanceof Element && e.target.closest("button, a, summary, textarea"))) return;
      if ((e.target as HTMLElement)?.tagName === "INPUT") {
        if (e.key === "Enter") {
          if (result) next();
          else check();
        }
        return;
      }
      if ((e.target as HTMLElement)?.tagName === "SELECT" || !q) return;
      if (!result && q.type === "mcq" && ["a", "b", "c", "d", "1", "2", "3", "4"].includes(e.key.toLowerCase())) {
        const map: Record<string, string> = { a: "A", b: "B", c: "C", d: "D", "1": "A", "2": "B", "3": "C", "4": "D" };
        setResp(map[e.key.toLowerCase()]);
      } else if (e.key === "Enter") {
        if (result) next();
        else check();
      }
      else if (e.key === "ArrowRight" && result) next();
      else if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!n)
    return (
      <div className="border-y border-line bg-bg">
        <h1 className="sr-only">Practice</h1>
        <EmptyState icon={<IList />} title="No questions match these filters." action={<LinkButton href={backHref}>Change filters</LinkButton>}>
          Try more difficulties, a different skill, or &ldquo;All questions&rdquo;.
        </EmptyState>
      </div>
    );

  const mm = Math.floor(elapsed / 60000), ss = Math.floor((elapsed % 60000) / 1000);
  const split = !!(q && (q.passage || q.passage2 || q.table));
  const done = Object.keys(outcomes).length;
  const right = Object.values(outcomes).filter(Boolean).length;

  const DIFF = { E: "Easy", M: "Medium", H: "Hard" } as const;
  const steps = result ? explanationSteps(result.explanation) : [];
  const helpOpen = !!q && openTutor === q.id;

  const list = (
    <ol className="desk-list">
      {items.slice(listPage*pageSize,(listPage+1)*pageSize).map((it, offset) => {
        const i = listPage*pageSize+offset;
        const o = outcomes[i];
        return (
          <li key={it.id}>
            <button onClick={() => go(i)} disabled={busy} aria-current={i === idx ? "true" : undefined} data-outcome={o === true ? "ok" : o === false ? "bad" : undefined}>
              <span className="desk-list-num">Q{i + 1}</span>{" "}
              <span>{DIFF[it.difficulty]}</span>
              {o === true && <><ICheckCircle className="h-4 w-4" /><span className="sr-only">correct</span></>}
              {o === false && <><IXCircle className="h-4 w-4" /><span className="sr-only">missed</span></>}
            </button>
          </li>
        );
      })}
    </ol>
  );

  return (
    <div className="practice-player fixed inset-0 z-40 flex bg-bg">
      <dialog ref={menu} className="desk-menu" aria-label="Question list">
        <header><h2>Questions</h2><button aria-label="Close question list" onClick={() => menu.current?.close()}><IX /></button></header>
        <p>{done} of {n} answered · {right} correct</p>
        <nav aria-label="Questions">{list}</nav>
        {n > pageSize && <div className="question-pages"><button aria-label="Previous page of questions" disabled={!listPage} onClick={()=>setListPage(listPage-1)}><IArrowL /></button><span>{listPage*pageSize+1}–{Math.min((listPage+1)*pageSize,n)} of {n}</span><button aria-label="Next page of questions" disabled={(listPage+1)*pageSize>=n} onClick={()=>setListPage(listPage+1)}><IArrowR /></button></div>}
      </dialog>

      <div className="desk-frame">
        <header className="desk-bar">
          <Link href={backHref} prefetch={false} aria-label="Exit practice" className="desk-exit"><IArrowL /><span>Practice</span></Link>
          <h1>{title === "Practice session" && q ? q.domain : title}</h1>
          <button className="desk-marks" onClick={() => menu.current?.showModal()} aria-label={`Show question list, question ${idx+1} of ${n}`}>
            {n <= 20
              ? <span className="desk-ticks" aria-hidden="true">{items.map((it, i) => <i key={it.id} data-now={i === idx || undefined} data-state={outcomes[i] === true ? "ok" : outcomes[i] === false ? "bad" : undefined} />)}</span>
              : <span className="desk-track" aria-hidden="true"><i style={{width: `${done/n*100}%`}} /></span>}
            <span>Question {idx + 1} of {n}</span>
          </button>
          {q && <span className="desk-clock" aria-label="Time on this question">{mm}:{String(ss).padStart(2, "0")}</span>}
          {q && <PaceChip items={items} done={done} spentMs={spentMs} enabled={paced} onToggle={() => setPaced((p) => !p)} />}
          {q && <div className="desk-tools">
            {signedIn && <ToolButton icon={<IBookmark filled={bookmarked} className="h-5 w-5" />} label={bookmarked ? "Saved" : "Save"} onClick={toggleBookmark} active={bookmarked} disabled={savingBookmark} />}
            {q.type === "mcq" && <ToolButton icon={<IStrike className="h-5 w-5" />} label="Eliminate" onClick={() => setStrikeMode((s) => !s)} active={strikeMode} />}
            {q.section === "math" && (
              <>
                <ToolButton icon={<IFormula className="h-5 w-5" />} label="Reference" onClick={() => setRefOpen((o) => !o)} active={refOpen} />
                <ToolButton icon={<ICalc className="h-5 w-5" />} label="Calculator" href={DESMOS_URL} />
              </>
            )}
          </div>}
          {q && <button type="button" ref={helpButton} className="desk-help-button"
            aria-expanded={helpOpen} aria-controls="desk-tutor"
            aria-label={helpOpen ? "Hide question help" : result ? "Walk me through it" : "Ask tutor"}
            onClick={event => {
              if (helpOpen) return closeTutor();
              pointerOpen.current = event.detail > 0;
              if (!result) setUsedHint(true);
              setTutorOpen(q.id);
            }}>
            <Owl size={28} /><span>{helpOpen ? "Hide tutor" : result ? "Walk me through it" : "Ask tutor"}</span>
          </button>}
        </header>

        {!q ? (
          <div className="desk-wait">{loadError ? <div role="alert" className="desk-wait-error"><p>{loadError}</p><Button onClick={()=>setRetry(x=>x+1)}>Try again</Button></div> : <Owl size={72} mood="loading" title="Loading question" />}</div>
        ) : (
          <div key={q.id} className="desk-workspace">
            <div className="desk-scroll">
              <div className="desk-layout" data-split={split}>
                {split && <section className="desk-passage" aria-label="Passage"><Passage q={q} /></section>}
                <section className="desk-question" aria-label="Question">
                  <p className="desk-qhead"><b>{q.skill}</b> · <span>{DIFF[q.difficulty]}</span></p>
                  <Rich text={q.stem} className={`desk-stem${q.stem.length > 160 ? " desk-stem-long" : ""}`} />
                  <div className="desk-response">
                    {q.type === "mcq" ? (
                      <Choices
                        plain
                        q={q}
                        selected={resp}
                        onSelect={setResp}
                        struck={struck}
                        onStrike={strikeMode ? (l) => setStruck((s) => { const x = new Set(s); if (x.has(l)) x.delete(l); else x.add(l); return x; }) : undefined}
                        reveal={result ? { answer: result.answer, dist: result.dist } : null}
                        disabled={!!result || busy}
                      />
                    ) : (
                      <SprInput plain value={resp} onChange={setResp} disabled={!!result || busy} reveal={result ? { answer: result.answer, correct: result.correct } : null} />
                    )}
                  </div>
                  {loadError && <p role="alert" className="desk-error">{loadError}</p>}
                  {result && (
                    <div className="desk-notes" role="status">
                      <div className="desk-verdict" data-correct={result.correct}>
                        <Owl key={`${idx}-${result.correct}`} size={44} mood={result.correct ? "celebrate" : "sad"} />
                        <h2>{result.correct ? "Correct" : "Not quite"}</h2>
                        <p className="sr-only">{`The answer is ${result.answer}.`}</p>
                      </div>
                      {q.section === "math" && steps.length > 1
                        ? <ol className="desk-steps">{steps.map((s, i) => <li key={i}><Rich text={s} /></li>)}</ol>
                        : <Rich text={result.explanation} className="desk-explain" />}
                      {!result.correct && result.saved && <MissReason key={q.id} qid={q.id} />}
                      <FlagQuestion key={`flag-${q.id}`} qid={q.id} />
                      {!result.saved && <p className="desk-save"><Link href="/signup">Create a free account</Link> to keep your answers and see your weak spots.</p>}
                    </div>
                  )}
                  <footer className="desk-actions" ref={actions}>
                    {idx > 0 && <Button variant="ghost" onClick={prev} disabled={busy}><IArrowL className="h-4 w-4" /> Back</Button>}
                    {result ? (
                      idx < n - 1 ? (
                        <Button onClick={next}>Next <IArrowR className="h-4 w-4" /></Button>
                      ) : (
                        <LinkButton href={backHref} variant="primary">Finish set</LinkButton>
                      )
                    ) : (
                      <Button variant="primary" onClick={check} disabled={!resp || busy || !q}>{busy ? "Checking…" : "Check"}</Button>
                    )}
                  </footer>
                  <p className="desk-keys">{q.type === "mcq" ? "A–D to choose · " : ""}Enter to check · ← → to move</p>
                </section>
              </div>
            </div>
            <aside className="desk-margin" hidden={!helpOpen} tabIndex={-1} ref={coach} id="desk-tutor"
              aria-label="Question help" onKeyDown={e => e.stopPropagation()} onKeyDownCapture={e => {
                if (e.key === "Escape" && e.target instanceof Element && !e.target.closest("select")) {
                  e.stopPropagation();
                  closeTutor();
                }
              }}>
              {!result && usedHint && <PracticeCoach q={q} onWork={setStudentWork} close={closeTutor} />}
              {result && <TutorTray q={q} response={resp} answer={result.answer} explanation={result.explanation} correct={result.correct} studentWork={studentWork} close={closeTutor} />}
            </aside>
          </div>
        )}
      </div>

      {refOpen && <ReferenceSheet onClose={() => setRefOpen(false)} />}
    </div>
  );
}
