"use client";
import { useEffect, useRef, useState } from "react";
import { ordinal, percentile } from "@/lib/onboarding";
import { estimateFromRaw } from "@/lib/scoring";
import { IX } from "../icons";

type Raw = { rw1: number; rw2: number; m1: number; m2: number };

function Module({ section, label, value, max, onChange }: { section: string; label: string; value: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="rounded-xl bg-surface p-3.5">
      <div className="flex flex-col items-start gap-1">
        <span className="whitespace-nowrap text-xs font-medium text-ink-2">{label}</span>
        <span className="flex items-baseline gap-1 tabular-nums">
          <input
            type="number"
            min={0}
            max={max}
            value={value}
            onChange={(e) => onChange(Math.max(0, Math.min(max, Math.round(Number(e.target.value) || 0))))}
            aria-label={`${section} ${label} correct answers`}
            className="w-14 rounded-md border border-transparent bg-transparent px-1 text-left text-[16px] font-medium outline-none hover:border-line-strong focus:border-red"
          />
          <span className="text-sm text-faint">/{max}</span>
        </span>
      </div>
      <input type="range" min={0} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={`${section} ${label} slider`} className="score-range mt-2" style={{ ["--track" as string]: `linear-gradient(to right, var(--red) ${(value / max) * 100}%, var(--surface-2) 0)` }} />
    </div>
  );
}

/** "What would my score be?" calculator. Opens as a dialog; estimate only. */
export function ScoreCalculator({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [raw, setRaw] = useState<Raw>({ rw1: 14, rw2: 14, m1: 11, m2: 11 });
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    if (!open || !node) return;
    node.showModal();
    return () => node.close();
  }, [open]);
  const est = estimateFromRaw(raw);
  const set = (p: Partial<Raw>) => setRaw((r) => ({ ...r, ...p }));

  return (
    <dialog ref={dialog} aria-labelledby="calc-title"
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl border-0 bg-bg p-0 text-ink shadow-pop backdrop:bg-black/40"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="w-full">
        <div className="flex items-center justify-between border-t-4 border-red-700 bg-accent-fill px-5 py-3.5 text-white">
          <h2 id="calc-title" className="text-[18px] font-medium">Score Calculator</h2>
          <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full bg-white/20 hover:bg-white/30" aria-label="Close"><IX className="h-4 w-4" /></button>
        </div>
        <div className="eyebrow flex justify-between bg-inverse px-5 py-1.5 text-white/90"><span>SAT score estimate</span><span>~{ordinal(percentile(est.total))} percentile</span></div>
        <div className="bg-gold-50 px-5 py-6 text-center">
          <p className="eyebrow text-ink">Your estimated score</p>
          <p className="mt-1 text-[64px] leading-none font-medium text-gold-600 tabular-nums">{est.total}</p>
          <p className="mt-1 text-sm text-muted">400–1600</p>
        </div>
        <div className="grid gap-5 p-5">
          <section>
            <div className="mb-2 flex items-baseline justify-between"><h3 className="text-[16px] font-medium">Reading and Writing</h3><span className="text-[17px] font-medium text-gold-600 tabular-nums">{est.rw}</span></div>
            <div className="grid grid-cols-2 gap-3"><Module section="Reading and Writing" label="Module 1" value={raw.rw1} max={27} onChange={(v) => set({ rw1: v })} /><Module section="Reading and Writing" label="Module 2" value={raw.rw2} max={27} onChange={(v) => set({ rw2: v })} /></div>
          </section>
          <section>
            <div className="mb-2 flex items-baseline justify-between"><h3 className="text-[16px] font-medium">Math</h3><span className="text-[17px] font-medium text-gold-600 tabular-nums">{est.math}</span></div>
            <div className="grid grid-cols-2 gap-3"><Module section="Math" label="Module 1" value={raw.m1} max={22} onChange={(v) => set({ m1: v })} /><Module section="Math" label="Module 2" value={raw.m2} max={22} onChange={(v) => set({ m2: v })} /></div>
          </section>
          <p className="text-center text-xs text-faint">This is an estimate from one simple curve. The real test&apos;s curve changes from exam to exam.</p>
        </div>
      </div>
    </dialog>
  );
}
