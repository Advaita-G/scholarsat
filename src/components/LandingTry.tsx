"use client";

import Link from "next/link";
import { useState } from "react";
import { ICheckCircle, IXCircle, IArrowR } from "./icons";

export type TryItem = {
  id: string; topic: string; difficulty: string;
  passageHtml?: string; stemHtml: string; choicesHtml: string[]; answer: string; explanationHtml: string;
};

/** Three real questions from the bank, answerable without an account. */
export function LandingTry({ items }: { items: TryItem[] }) {
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const q = items[i];
  const done = pick !== null;
  const right = done && "ABCD"[pick] === q.answer;
  const last = i === items.length - 1;
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-bg shadow-card">
      <div className="flex items-center justify-between gap-3 border-t-4 border-red-700 bg-accent-fill px-5 py-3 text-white">
        <p className="text-[15px] font-medium">Question {i + 1} of {items.length}</p>
        <p className="text-[13px] text-white/90">{q.topic} · {q.difficulty}</p>
      </div>
      <div className="p-5 sm:p-6">
        {q.passageHtml && <div className="mb-4 rounded-xl border border-line bg-surface p-4 text-[15px] leading-relaxed text-ink" dangerouslySetInnerHTML={{ __html: q.passageHtml }} />}
        <div className="text-[16px] leading-relaxed text-ink" dangerouslySetInnerHTML={{ __html: q.stemHtml }} />
        <fieldset className="mt-4 grid gap-2.5">
          <legend className="sr-only">Answer choices</legend>
          {q.choicesHtml.map((html, k) => {
            const isAnswer = "ABCD"[k] === q.answer;
            const state = !done ? "idle" : isAnswer ? "right" : k === pick ? "wrong" : "off";
            return (
              <button key={k} type="button" disabled={done} onClick={() => setPick(k)} data-state={state}
                className="lp-choice flex min-h-12 items-center gap-3 rounded-xl border px-4 py-2.5 text-left text-[15px]">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-current text-[13px] font-medium" aria-hidden="true">{"ABCD"[k]}</span>
                <span className="min-w-0 flex-1" dangerouslySetInnerHTML={{ __html: html }} />
                {state === "right" && <ICheckCircle className="h-5 w-5 shrink-0" aria-label="Correct answer" />}
                {state === "wrong" && <IXCircle className="h-5 w-5 shrink-0" aria-label="Your answer" />}
              </button>
            );
          })}
        </fieldset>
        <div aria-live="polite" className="mt-4">
          {done && (
            <div className={`rounded-xl border p-4 text-[15px] leading-relaxed ${right ? "border-ok/30 bg-ok-50" : "border-bad/30 bg-bad-50"}`}>
              <p className="font-medium text-ink">{right ? "Correct." : `Not quite. The answer is ${q.answer}.`}</p>
              <div className="mt-1.5 text-ink-2" dangerouslySetInnerHTML={{ __html: q.explanationHtml }} />
            </div>
          )}
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] text-muted">No account needed.</p>
          {done && (last
            ? <Link href="/practice" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent-fill px-5 text-[15px] font-medium text-white">Keep practicing <IArrowR className="h-4 w-4" /></Link>
            : <button type="button" onClick={() => { setI(i + 1); setPick(null); }} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent-fill px-5 text-[15px] font-medium text-white">Next question <IArrowR className="h-4 w-4" /></button>)}
        </div>
      </div>
    </div>
  );
}
