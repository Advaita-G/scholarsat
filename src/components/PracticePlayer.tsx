"use client";
import "./practice.css";
import { PracticeCoach } from "./tutor/PracticeCoach";
import "./study-desk.css";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Difficulty, Question } from "@/lib/types";
import { Choices, Passage, SprInput } from "./QuestionBody";
import { DESMOS_URL, ReferenceSheet, ToolButton } from "./MathTools";
import { Rich } from "./Rich";
import { Owl } from "./Owl";
import { TeachButton } from "./tutor/TeachButton";
import { setTutorOpen, useTutorOpenFor } from "@/lib/tutor-store";
import { TutorTray } from "./tutor/TutorTray";
import { Button, DiffBadge, EmptyState, LinkButton } from "./ui";
import { IArrowL, IArrowR, IBookmark, ICalc, ICheckCircle, IFormula, IList, ISparkle, IStrike, IX, IXCircle } from "./icons";

type PQ = Omit<Question, "answer" | "explanation">;
type Result = { correct: boolean; answer: string; explanation: string; saved: boolean; dist?: Record<string, number> };
type Item = { id: string; difficulty: Difficulty };

export function PracticePlayer({ items, signedIn, title, backHref = "/practice" }: { items: Item[]; signedIn: boolean; title: string; backHref?: string }) {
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
  useEffect(() => {
    if (openTutor && coach.current) coach.current.focus();
  }, [openTutor]);
  const [result, setResult] = useState<Result | null>(null);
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
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (signal.aborted) return;
      setQ(data.question); setBookmarked(data.bookmarked);
      start.current = Date.now() - (saved?.elapsed ?? 0);
      setElapsed(saved?.elapsed ?? 0);
    } catch { if (!signal.aborted) setLoadError("Could not load this question."); }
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
      const request = await fetch("/api/attempt", { method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({id:q.id,response:resp,timeMs}) });
      if (!request.ok) throw new Error();
      const r:Result = await request.json();
      graded.current.set(q.id,{result:r,response:resp,elapsed:timeMs});
      setOutcomes(o=>({...o,[idx]:r.correct}));
      if (activeId.current===q.id) { setTutorOpen(null); setResult(r); setElapsed(timeMs); setLoadError(""); }
    } catch { if(activeId.current===q.id) setLoadError("Could not check this answer. Try again."); }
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

  const list = (
    <ul className="grid gap-1 p-3">
      {items.slice(listPage*pageSize,(listPage+1)*pageSize).map((it, offset) => {
        const i = listPage*pageSize+offset;
        const o = outcomes[i];
        const active = i === idx;
        return (
          <li key={it.id}>
            <button onClick={() => go(i)} disabled={busy} aria-current={active ? "true" : undefined} className={`flex w-full items-center gap-3 border-b px-3 py-2 text-left transition-colors ${active ? "border-red-200 bg-red-50" : "border-transparent hover:bg-surface-2"}`}>
              <span className={`w-9 text-[15px] tabular-nums ${active ? "font-medium text-red" : "text-ink-2"}`}>Q{i + 1}</span>
              <DiffBadge d={it.difficulty} />
              <span className="ml-auto">
                {o === true && <ICheckCircle className="h-4 w-4 text-ok-500" />}
                {o === false && <IXCircle className="h-4 w-4 text-bad" />}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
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
        <header className="desk-header">
          <Link href={backHref} prefetch={false} aria-label="Exit practice" className="desk-exit"><IArrowL /><span>Practice</span></Link>
          <h1>{title === "Practice session" && q ? q.domain : title}</h1>
          <button className="desk-counter" onClick={() => menu.current?.showModal()} aria-label={`Show question list, question ${idx+1} of ${n}`}><IList /><span>Question {idx + 1} of {n}</span></button>
        </header>
        <div className="desk-progress" aria-hidden="true"><i style={{width: `${done/n*100}%`}} /></div>
        {q && <div className="desk-tools">
          <span className="desk-subject">{q.section === "math" ? "Math" : "Reading and Writing"}</span>
          <span className="desk-clock" aria-label="Time on this question">{mm}:{String(ss).padStart(2, "0")}</span>
          <div>
            {signedIn && <ToolButton icon={<IBookmark filled={bookmarked} className="h-5 w-5" />} label={bookmarked ? "Saved" : "Save"} onClick={toggleBookmark} active={bookmarked} disabled={savingBookmark} />}
            {q?.type === "mcq" && <ToolButton icon={<IStrike className="h-5 w-5" />} label="Eliminate" onClick={() => setStrikeMode((s) => !s)} active={strikeMode} />}
            {q?.section === "math" && (
              <>
                <ToolButton icon={<IFormula className="h-5 w-5" />} label="Reference" onClick={() => setRefOpen((o) => !o)} active={refOpen} />
                <ToolButton icon={<ICalc className="h-5 w-5" />} label="Calculator" href={DESMOS_URL} />
              </>
            )}
          </div>
        </div>}

        {/* Body */}
        {!q ? (
          <div className="flex flex-1 items-center justify-center">{loadError ? <div role="alert"><p>{loadError}</p><Button onClick={()=>setRetry(x=>x+1)}>Try again</Button></div> : <Owl size={72} mood="loading" title="Loading question" />}</div>
        ) : (
          <div key={q.id} className="desk-scroll">
            <div className="desk-layout" data-split={split} data-help={openTutor === q.id}>
              <article className="desk-paper">
                <header className="desk-question-heading"><span className="desk-folio" aria-hidden="true">{String(idx + 1).padStart(2, "0")}</span><span>{q.skill}</span><DiffBadge d={q.difficulty} /></header>
                <div className="desk-exercise">
                  <section className={split ? "desk-passage" : "desk-stem"} aria-label={split ? "Passage" : "Question"}>
                    {split ? <Passage q={q} /> : <Rich text={q.stem} />}
                  </section>
                  <section aria-label="Answer" className="desk-answer">
                    {split && <Rich text={q.stem} className="desk-stem" />}
                    {q.type === "mcq" ? (
                      <Choices
                        q={q}
                        selected={resp}
                        onSelect={setResp}
                        struck={struck}
                        onStrike={
                          strikeMode
                            ? (l) =>
                                setStruck((s) => {
                                  const x = new Set(s);
                                  if (x.has(l)) x.delete(l);
                                  else x.add(l);
                                  return x;
                                })
                            : undefined
                        }
                        reveal={result ? { answer: result.answer, dist: result.dist } : null}
                        disabled={!!result || busy}
                      />
                    ) : (
                      <SprInput value={resp} onChange={setResp} disabled={!!result || busy} reveal={result ? { answer: result.answer, correct: result.correct } : null} />
                    )}

                    {result && (
                      <div className={`mt-5 border-t py-4 ${result.correct ? "border-ok-500" : "border-bad"}`} role="status">
                        <div className="flex items-center gap-3">
                          <Owl key={`${idx}-${result.correct}`} size={32} mood={result.correct ? "celebrate" : "sad"} />
                          <p className={`text-[17px] font-medium ${result.correct ? "text-ok" : "text-bad"}`}>
                            {result.correct ? "Correct! Nice work." : `Not quite. The answer is ${result.answer}.`}
                          </p>
                        </div>
                        <div className="mt-3 text-[15px] text-ink"><Rich text={result.explanation} /></div>
                        <div className="mt-4">
                          <TeachButton qid={q.id} correct={result.correct} saved={result.saved} />
                        </div>
                        {!result.saved && (
                          <p className="mt-3 text-xs text-muted">
                            <Link href="/signup" className="font-medium text-red hover:underline">Create a free account</Link> to save progress and track weak spots.
                          </p>
                        )}
                      </div>
                    )}
                    {loadError && <p role="alert" className="text-bad">{loadError}</p>}
                    <footer className="desk-actions">
                      {!result && <button type="button" className="desk-help-button" ref={helpButton}
                        aria-expanded={openTutor === q.id} aria-controls="desk-tutor"
                        onClick={() => { setUsedHint(true); setTutorOpen(openTutor === q.id ? null : q.id); }}>
                        <ISparkle />{openTutor === q.id ? "Close tutor" : "Ask tutor"}
                      </button>}
                      <div className="desk-nav">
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
                      </div>
                    </footer>
                  </section>
                </div>
              </article>
              <section className="desk-side" tabIndex={-1} ref={coach} id="desk-tutor" aria-label="Question help" hidden={openTutor !== q.id}>
                {usedHint && !result && <PracticeCoach q={q} onWork={setStudentWork} close={() => { setTutorOpen(null); helpButton.current?.focus(); }} />}
                {result && <TutorTray q={q} response={resp} answer={result.answer} explanation={result.explanation} correct={result.correct} studentWork={studentWork} />}
              </section>
            </div>
          </div>
        )}
      </div>

      {refOpen && <ReferenceSheet onClose={() => setRefOpen(false)} />}
    </div>
  );
}
