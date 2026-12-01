"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Question } from "@/lib/types";
import { SECTION_LABEL } from "@/lib/types";
import { Choices, Passage, SprInput } from "./QuestionBody";
import { DESMOS_URL, ReferenceSheet, ToolButton } from "./MathTools";
import { Owl } from "./Owl";
import { Rich } from "./Rich";
import { Button } from "./ui";
import { IArrowL, IArrowR, IBookmark, ICalc, IChevD, IClock, IFormula, IStrike } from "./icons";

type PQ = Omit<Question, "answer" | "explanation">;
type View = { finished: boolean; current: number; section: "rw" | "math"; minutes: number; started: boolean; remainingMs: number; questions: PQ[]; answers: Record<string, string>; flags: string[] };
type Change = { module: number; qid: string } & ({ action: "answer"; value: string } | { action: "flag"; flagged: boolean });

export function TestRunner({ id }: { id: number }) {
  const router = useRouter();
  const [v, setV] = useState<View | null>(null);
  const [i, setI] = useState(0);
  const [left, setLeft] = useState(0);
  const [showGrid, setShowGrid] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [hideTimer, setHideTimer] = useState(false);
  const [strikeMode, setStrikeMode] = useState(false);
  const [refOpen, setRefOpen] = useState(false);
  const [struck, setStruck] = useState<Record<string, Set<string>>>({});
  const [working, setWorking] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [error, setError] = useState("");
  const [saveError, setSaveError] = useState(false);
  const deadline = useRef(0);
  const submitting = useRef(false);
  const writes = useRef(Promise.resolve());
  const unsaved = useRef(new Map<string, Change>());

  const post = useCallback(async (body: object) => {
    const r = await fetch(`/api/tests/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error();
    return (await r.json()) as View;
  }, [id]);

  const apply = useCallback((nv: View) => {
    setV(nv);
    deadline.current = Date.now() + nv.remainingMs;
    setLeft(nv.remainingMs);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/tests/${id}`, { signal: controller.signal }).then(async (r) => {
      if (!r.ok) throw new Error();
      const view: View = await r.json();
      if (controller.signal.aborted) return;
      if (view.finished) router.replace(`/tests/${id}/report`);
      else apply(view);
    }).catch(() => { if (!controller.signal.aborted) setLoadError(true); });
    return () => controller.abort();
  }, [id, loadAttempt, router, apply]);

  const save = (change: Change) => {
    const key = `${change.action}:${change.qid}`;
    unsaved.current.set(key, change);
    writes.current = writes.current.then(async () => {
      if (unsaved.current.get(key) !== change) return;
      try {
        await post(change);
        if (unsaved.current.get(key) === change) unsaved.current.delete(key);
        if (!unsaved.current.size) setSaveError(false);
      } catch {
        setSaveError(true);
      }
    });
  };

  const currentModule = v?.current;
  const submit = useCallback(async () => {
    if (submitting.current || currentModule === undefined) return;
    submitting.current = true;
    setWorking(true);
    setError("");
    setConfirm(false);
    try {
      await writes.current;
      if (unsaved.current.size) return;
      const nv = await post({ action: "submit", module: currentModule });
      if (nv.finished) router.push(`/tests/${id}/report`);
      else { setI(0); apply(nv); }
    } catch {
      setError("Could not submit this module. Try again.");
    } finally {
      submitting.current = false;
      setWorking(false);
    }
  }, [currentModule, post, router, id, apply]);

  useEffect(() => {
    if (!v?.started) return;
    const t = setInterval(() => {
      const l = Math.max(0, deadline.current - Date.now());
      setLeft(l);
      if (l === 0) {
        clearInterval(t);
        void submit();
      }
    }, 500);
    return () => clearInterval(t);
  }, [v?.started, submit]);

  if (!v) return <div className="grid h-96 place-items-center">{loadError ? (
    <div className="text-center">
      <p role="alert" className="mb-4 text-bad">Could not load your test. Try again.</p>
      <Button onClick={() => { setLoadError(false); setLoadAttempt((count) => count + 1); }}>Try again</Button>
    </div>
  ) : <Owl size={72} mood="loading" title="Loading test" />}</div>;

  const moduleLabel = `${SECTION_LABEL[v.section]} · Module ${(v.current % 2) + 1}`;

  if (!v.started)
    return (
      <div className="mx-auto max-w-xl animate-rise overflow-hidden rounded-2xl border border-line bg-bg shadow-card">
        <div className="border-t-4 border-red-700 bg-accent-fill px-8 py-6 text-white">
          <p className="eyebrow text-white/80">Section {v.current < 2 ? 1 : 2} of 2 · Module {(v.current % 2) + 1} of 2</p>
          <h1 className="mt-1 text-[26px] font-medium">{SECTION_LABEL[v.section]}</h1>
        </div>
        <div className="p-8">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-surface p-4"><p className="text-[28px] leading-none font-medium tabular-nums">{v.questions.length}</p><p className="mt-1 text-sm text-muted">questions</p></div>
            <div className="rounded-xl bg-surface p-4"><p className="text-[28px] leading-none font-medium tabular-nums">{v.minutes}</p><p className="mt-1 text-sm text-muted">minutes</p></div>
          </div>
          <p className="mt-5 text-sm text-muted">The timer starts when you begin and keeps running if you leave. When time runs out, the module submits automatically.</p>
          {error && <p role="alert" className="mt-4 text-sm text-bad">{error}</p>}
          <Button size="lg" className="mt-6 w-full" disabled={working} onClick={async () => {
            setWorking(true);
            setError("");
            try { apply(await post({ action: "start", module: v.current })); }
            catch { setError("Could not start this module. Try again."); }
            finally { setWorking(false); }
          }}>{working ? "Starting…" : <>Begin module <IArrowR className="h-4 w-4" /></>}</Button>
        </div>
      </div>
    );

  const q = v.questions[i];
  const answer = v.answers[q.id] ?? "";
  const setAnswer = (value: string) => {
    if (submitting.current) return;
    setV((current) => current && { ...current, answers: { ...current.answers, [q.id]: value } });
    save({ action: "answer", module: v.current, qid: q.id, value });
  };
  const flagged = v.flags.includes(q.id);
  const mm = Math.floor(left / 60000), ss = Math.floor((left % 60000) / 1000);
  const answeredCount = v.questions.filter((x) => v.answers[x.id]).length;
  const split = !!(q.passage || q.table);
  const lowTime = left < 5 * 60000;
  const answerLocked = working || left === 0;

  return (
    <div className="fixed inset-0 z-40 flex flex-col overflow-hidden bg-bg">
      <header className="grid h-[60px] shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 border-b-4 border-red-700 bg-accent-fill px-3 text-white sm:h-[68px] sm:gap-3 sm:px-6">
        <div className="min-w-0">
          <p className="truncate text-[15px] font-medium">{moduleLabel}</p>
          <p className="text-xs text-white/75">{answeredCount} of {v.questions.length} answered</p>
        </div>
        <div className="flex flex-col items-center">
          {!hideTimer ? (
            <span className={`rounded-lg px-2 font-mono text-[22px] leading-tight tabular-nums ${lowTime ? "bg-bg text-red" : ""}`} role="timer" aria-live={left < 60000 ? "polite" : "off"}>{mm}:{String(ss).padStart(2, "0")}</span>
          ) : (
            <IClock className="h-6 w-6" />
          )}
          <button onClick={() => setHideTimer((h) => !h)} className="rounded-full border border-white/40 px-2.5 text-[11px] hover:bg-white/10">{hideTimer ? "Show" : "Hide"}</button>
        </div>
        <div className="flex items-center justify-end gap-0.5">
          {q.type === "mcq" && <ToolButton icon={<IStrike className="h-5 w-5" />} label="Eliminate" onClick={() => setStrikeMode((s) => !s)} active={strikeMode} />}
          {v.section === "math" && (
            <>
              <ToolButton icon={<IFormula className="h-5 w-5" />} label="Reference" onClick={() => setRefOpen((o) => !o)} active={refOpen} />
              <ToolButton icon={<ICalc className="h-5 w-5" />} label="Calculator" href={DESMOS_URL} />
            </>
          )}
        </div>
      </header>
      <div className="eyebrow shrink-0 bg-inverse py-1 text-center text-white/90">ScholarSAT practice test</div>

      <div className="scroll-thin flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
        {split && (
          <section className="scroll-thin border-b border-line px-6 py-7 lg:w-1/2 lg:overflow-y-auto lg:border-b-0 lg:border-r-4 lg:border-r-surface-2 lg:px-9 lg:py-9" aria-label="Passage">
            <Passage q={q} />
          </section>
        )}
        <section className={`scroll-thin px-6 py-7 lg:overflow-y-auto lg:px-9 lg:py-9 ${split ? "lg:w-1/2" : "mx-auto w-full max-w-3xl"}`} aria-label="Question">
          <div className="mb-5 flex items-center gap-3 border-b border-line bg-surface pr-2">
            <span className="grid h-11 w-11 place-items-center bg-inverse text-[17px] font-medium text-white tabular-nums">{i + 1}</span>
            <button disabled={answerLocked} onClick={() => {
              if (submitting.current) return;
              setV((current) => current && { ...current, flags: flagged ? current.flags.filter((qid) => qid !== q.id) : [...current.flags, q.id] });
              save({ action: "flag", module: v.current, qid: q.id, flagged: !flagged });
            }} aria-pressed={flagged} className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm ${flagged ? "font-medium text-red" : "text-ink-2 hover:bg-surface-2"}`}>
              <IBookmark filled={flagged} className="h-4 w-4" /> Mark for review
            </button>
          </div>
          <Rich text={q.stem} className="mb-5 text-[17px] text-ink" />
          {q.type === "mcq" ? (
            <Choices
              q={q}
              selected={answer}
              onSelect={setAnswer}
              disabled={answerLocked}
              struck={struck[q.id] ?? new Set()}
              onStrike={
                strikeMode
                  ? (l) =>
                      setStruck((s) => {
                        const n = new Set(s[q.id] ?? []);
                        if (n.has(l)) n.delete(l);
                        else n.add(l);
                        return { ...s, [q.id]: n };
                      })
                  : undefined
              }
            />
          ) : (
            <SprInput value={answer} onChange={setAnswer} disabled={answerLocked} />
          )}
        </section>
      </div>

      <footer className="relative shrink-0 border-t border-line bg-bg px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
        {saveError && <div className="mx-auto mb-2 flex max-w-6xl flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-bad">Some answers or flags could not be saved.</p>
          <Button size="sm" variant="secondary" disabled={working} onClick={() => { for (const change of unsaved.current.values()) save(change); }}>Retry saving</Button>
        </div>}
        {error && <p role="alert" className="mx-auto mb-2 max-w-6xl text-sm text-bad">{error}</p>}
        {answerLocked && !working && !saveError && <Button size="sm" className="mb-2" onClick={submit}>Submit finished module</Button>}
        {working && <p role="status" className="mx-auto mb-2 max-w-6xl text-sm">Submitting module…</p>}
        {showGrid && (
          <div className="absolute bottom-full left-1/2 mb-3 w-[min(94vw,640px)] -translate-x-1/2 animate-rise rounded-2xl border border-line bg-bg p-5 shadow-pop">
            <p className="text-center font-medium">{moduleLabel}</p>
            <div className="mt-2 flex flex-wrap justify-center gap-4 border-b border-line pb-3 text-xs text-muted">
              <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded border border-dashed border-ink/40" /> Unanswered</span>
              <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-red" /> Answered</span>
              <span className="flex items-center gap-1.5"><IBookmark filled className="h-3 w-3 text-gold-600" /> For review</span>
            </div>
            <div className="mt-4 grid grid-cols-7 gap-2 sm:grid-cols-10">
              {v.questions.map((x, k) => (
                <button key={x.id} onClick={() => { setI(k); setShowGrid(false); }} className={`relative h-10 rounded-lg text-sm font-medium tabular-nums ${v.answers[x.id] ? "bg-accent-fill text-white" : "border border-dashed border-ink/40 text-ink"} ${k === i ? "ring-2 ring-ink ring-offset-2" : ""}`} aria-label={`Question ${k + 1}${v.answers[x.id] ? ", answered" : ""}${v.flags.includes(x.id) ? ", marked for review" : ""}`}>
                  {k + 1}
                  {v.flags.includes(x.id) && <IBookmark filled className="absolute -right-1 -top-1.5 h-3.5 w-3.5 text-gold-600" />}
                </button>
              ))}
            </div>
            <div className="mt-4 flex justify-center"><Button variant="secondary" size="sm" onClick={() => { setShowGrid(false); setConfirm(true); }}>Go to submit</Button></div>
          </div>
        )}
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <Button variant="ghost" size="sm" disabled={working} className="hidden sm:inline-flex" onClick={() => setConfirm(true)}>Submit module</Button>
          <button disabled={working} onClick={() => setShowGrid((s) => !s)} aria-expanded={showGrid} className="btn-3d inline-flex items-center gap-2 rounded-xl border-b-black bg-inverse px-4 py-2 text-sm font-medium text-white">
            Question {i + 1} of {v.questions.length} <IChevD className={`h-4 w-4 transition-transform ${showGrid ? "" : "rotate-180"}`} />
          </button>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0 || working}><IArrowL className="h-4 w-4" /> Back</Button>
            {i < v.questions.length - 1 ? (
              <Button disabled={working} onClick={() => setI(i + 1)}>Next <IArrowR className="h-4 w-4" /></Button>
            ) : (
              <Button variant="gold" disabled={working} onClick={() => setConfirm(true)}>Review &amp; submit</Button>
            )}
          </div>
        </div>
      </footer>

      {refOpen && <ReferenceSheet onClose={() => setRefOpen(false)} />}

      {confirm && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-inverse/40 p-4" role="dialog" aria-modal="true" aria-labelledby="sub-title">
          <div className="w-full max-w-md animate-rise overflow-hidden rounded-2xl bg-bg shadow-pop">
            <div className="border-t-4 border-red-700 bg-accent-fill px-6 py-4 text-white"><h2 id="sub-title" className="text-[18px] font-medium">Submit this module?</h2></div>
            <div className="p-6">
              <p className="text-sm text-muted">You answered <span className="font-medium text-ink">{answeredCount} of {v.questions.length}</span> questions{v.flags.length ? ` and marked ${v.flags.length} for review` : ""}. You can&apos;t come back to this module after submitting.</p>
              <div className="mt-6 flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setConfirm(false)}>Keep working</Button>
                <Button onClick={submit}>Submit module</Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
