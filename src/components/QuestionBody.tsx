"use client";
import { Rich } from "./Rich";
import { ICheck, ICheckCircle, IX, IXCircle } from "./icons";
import type { Question } from "@/lib/types";

type PQ = Omit<Question, "answer" | "explanation">;

export function Passage({ q }: { q: PQ }) {
  if (!q.passage && !q.passage2 && !q.table) return null;
  return (
    <div className="space-y-5 text-[17px] leading-relaxed text-ink">
      {q.passage && <Rich text={q.passage} />}
      {q.passage2 && <Rich text={q.passage2} className="border-t border-line pt-5" />}
      {q.table && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[280px] border-collapse text-[15px]">
            {q.table.caption && <caption className="mb-2 text-left font-medium">{q.table.caption}</caption>}
            <thead>
              <tr>
                {q.table.headers.map((h, i) => (
                  <th key={i} className="border border-line-strong bg-surface px-3 py-2 text-left font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {q.table.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((c, j) => (
                    <td key={j} className={`border border-line-strong px-3 py-2 ${j === 0 ? "font-medium" : "tabular-nums"}`}>{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const L = ["A", "B", "C", "D"];

export function Choices({
  q,
  selected,
  onSelect,
  struck,
  onStrike,
  reveal,
  disabled,
  plain,
}: {
  q: PQ;
  selected: string;
  onSelect: (v: string) => void;
  struck?: Set<string>;
  /** When provided, an eliminate button is shown beside each choice. */
  onStrike?: (l: string) => void;
  /** `dist` = how many people picked each choice, shown as a crowd breakdown under every option. `answer: null` shows the crowd only: nothing is marked right or wrong (daily poll). */
  reveal?: { answer: string | null; dist?: Record<string, number> } | null;
  disabled?: boolean;
  /** Rows on the page (practice desk): marks and words show state, no tinted option boxes. */
  plain?: boolean;
}) {
  if (plain) return <PlainChoices q={q} selected={selected} onSelect={onSelect} struck={struck} onStrike={onStrike} reveal={reveal} disabled={disabled} />;
  const total = reveal?.dist ? Object.values(reveal.dist).reduce((a, b) => a + b, 0) : 0;
  return (
    <fieldset className="grid gap-3">
      <legend className="sr-only">Answer choices</legend>
      {q.choices!.map((c, i) => {
        const l = L[i];
        const isSel = selected === l;
        const isStruck = struck?.has(l);
        const isAns = reveal?.answer != null && reveal.answer === l;
        const wrongSel = !!reveal && reveal.answer !== null && isSel && !isAns;
        const tone = isAns
          ? "border-ok-500 bg-ok-50"
          : wrongSel
            ? "border-bad bg-bad-50"
            : isSel
              ? "border-red bg-red-50"
              : "border-line-strong bg-bg hover:bg-surface";
        return (
          <div key={l} className="flex items-stretch gap-2">
            <div className="min-w-0 flex-1">
            <label className={`relative flex min-h-[64px] items-center gap-4 rounded-xl border-2 px-4 py-3 focus-within:ring-2 focus-within:ring-red transition-colors duration-200 ease-out ${tone} ${wrongSel ? "shake-x" : ""} ${disabled ? "cursor-default" : "cursor-pointer"}`}>
              <input type="radio" name={`q-${q.id}`} className="sr-only" checked={isSel} disabled={disabled} onChange={() => onSelect(l)} />
              <span
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 text-sm font-medium transition-colors ${
                  isAns ? "border-ok-500 bg-ok-fill text-white" : wrongSel ? "border-bad bg-bad-fill text-white" : isSel ? "border-red bg-accent-fill text-white" : "border-ink/70 text-ink"
                }`}
              >
                {l}
              </span>
              <Rich text={c} className={`min-w-0 flex-1 text-[16px] ${isStruck ? "text-faint line-through decoration-2" : ""}`} />
              {isAns && <ICheckCircle className="pop-big h-6 w-6 shrink-0 text-ok-500" />}
              {wrongSel && <IXCircle className="pop-big h-6 w-6 shrink-0 text-bad" />}
            </label>
            {reveal?.dist && total > 0 && (() => {
              const n = reveal.dist[l] ?? 0;
              const pct = Math.round((n / total) * 100);
              return (
                <div className="mt-1.5 flex items-center gap-2" role="img" aria-label={`${pct} percent of ${total} people chose ${l}`}>
                  <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                    <div className={`h-full rounded-full ${isAns ? "bg-ok-fill" : wrongSel ? "bg-bad-fill" : isSel ? "bg-accent-fill" : "bg-line-strong"}`} style={{ width: `${pct}%` }} />
                  </div>
                  <span className="w-[11ch] shrink-0 text-right text-xs tabular-nums text-ink-2" aria-hidden="true">{pct}% ({n.toLocaleString()})</span>
                </div>
              );
            })()}
            </div>
            {onStrike && !reveal && (
              <button
                type="button"
                onClick={() => onStrike(l)}
                className={`w-11 shrink-0 rounded-xl border-2 text-xs font-medium ${isStruck ? "border-ink bg-inverse text-white" : "border-line text-muted hover:border-ink/30"}`}
                aria-pressed={isStruck}
                aria-label={isStruck ? `Undo eliminate choice ${l}` : `Eliminate choice ${l}`}
                title="Eliminate choice"
              >
                <span className="line-through">{l}</span>
              </button>
            )}
          </div>
        );
      })}
    </fieldset>
  );
}

function PlainChoices({ q, selected, onSelect, struck, onStrike, reveal, disabled }: {
  q: PQ; selected: string; onSelect: (v: string) => void; struck?: Set<string>; onStrike?: (l: string) => void;
  reveal?: { answer: string | null; dist?: Record<string, number> } | null; disabled?: boolean;
}) {
  const total = reveal?.dist ? Object.values(reveal.dist).reduce((sum, x) => sum + x, 0) : 0;
  return (
    <fieldset className="desk-choices">
      <legend className="sr-only">Answer choices</legend>
      {q.choices!.map((c, i) => {
        const l = L[i];
        const isSel = selected === l;
        const isAns = reveal?.answer != null && reveal.answer === l;
        const wrongSel = !!reveal && reveal.answer !== null && isSel && !isAns;
        const state = isAns ? "answer" : wrongSel ? "wrong" : isSel ? "selected" : undefined;
        return (
          <div key={l} className="desk-choice" data-state={state} data-struck={struck?.has(l) || undefined}>
            <label>
              <input type="radio" name={`q-${q.id}`} className="sr-only" checked={isSel} disabled={disabled} onChange={() => onSelect(l)} />
              <span className="desk-letter" aria-hidden="true">{isAns ? <ICheck /> : wrongSel ? <IX /> : l}</span>
              <span className="sr-only">{l}.</span>
              <Rich text={c} className="desk-choice-text" />
              {reveal && (
                <span className="desk-meta">
                  {reveal.dist && total > 0 && (() => {
                    const pct = Math.round(((reveal.dist[l] ?? 0) / total) * 100);
                    return <span className="desk-crowd"><span aria-hidden="true">{pct}% picked</span><span className="sr-only">{`${pct} percent of ${total} people chose ${l}.`}</span></span>;
                  })()}
                  {isAns && <span className="desk-tag">{isSel ? "Your answer, correct" : "Correct answer"}</span>}
                  {wrongSel && <span className="desk-tag">Your answer</span>}
                </span>
              )}
            </label>
            {onStrike && !reveal && (
              <button type="button" className="desk-strike" onClick={() => onStrike(l)} aria-pressed={!!struck?.has(l)}
                aria-label={struck?.has(l) ? `Undo eliminate choice ${l}` : `Eliminate choice ${l}`}>
                {struck?.has(l) ? "Undo" : <span className="line-through">{l}</span>}
              </button>
            )}
          </div>
        );
      })}
    </fieldset>
  );
}

export function SprInput({ value, onChange, disabled, reveal, plain }: { value: string; onChange: (v: string) => void; disabled?: boolean; reveal?: { answer: string; correct: boolean } | null; plain?: boolean }) {
  if (plain) return (
    <div className="desk-gridin" data-state={reveal ? (reveal.correct ? "correct" : "wrong") : undefined}>
      <div>
        <label htmlFor="spr">Your answer</label>
        <span className="desk-gridin-field">
          <input id="spr" inputMode="text" autoComplete="off" maxLength={7} value={value} disabled={disabled} placeholder="e.g. 2/3"
            aria-describedby="spr-format" onChange={(e) => onChange(e.target.value.replace(/[^0-9./-]/g, ""))} />
          {reveal && (reveal.correct ? <><ICheck /><span className="sr-only">Correct</span></> : <><IX /><span className="sr-only">Incorrect</span></>)}
        </span>
        <span id="spr-format" className="desk-gridin-format">Whole number, decimal, or fraction. Negatives allowed.</span>
      </div>
      {reveal && !reveal.correct && (
        <div className="desk-gridin-answer">
          <span>Correct answer</span>
          <span className="desk-gridin-field"><output>{reveal.answer}</output><ICheck /></span>
        </div>
      )}
    </div>
  );
  return (
    <div className="max-w-xs">
      <label className="mb-1.5 block text-sm font-medium" htmlFor="spr">Your answer</label>
      <input
        id="spr"
        inputMode="text"
        autoComplete="off"
        maxLength={7}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9./-]/g, ""))}
        className={`w-full rounded-xl border-2 px-4 py-3 font-mono text-xl tabular-nums outline-none focus:border-red ${
          reveal ? (reveal.correct ? "border-ok-500 bg-ok-50" : "border-bad bg-bad-50") : "border-line-strong"
        }`}
        placeholder="e.g. 2/3"
      />
      <p className="mt-1.5 text-xs text-muted">Whole number, decimal, or fraction. Negatives allowed.</p>
      {reveal && !reveal.correct && (
        <p className="mt-2 text-sm">
          Correct answer: <span className="font-medium text-ok">{reveal.answer}</span>
        </p>
      )}
    </div>
  );
}
