"use client";

import { clock, paceStatus, type Pace, type PaceItem } from "@/lib/pace";

const TEXT: Record<Pace, string> = { start: "Pace", ahead: "Ahead", on: "On pace", behind: "Behind" };

/** Small readout in the practice bar: time against the budget for the questions finished so far. */
export function PaceChip({ items, done, spentMs, enabled, onToggle }: { items: readonly PaceItem[]; done: number; spentMs: number; enabled: boolean; onToggle: () => void }) {
  const { pace, diffMs } = paceStatus(items, done, spentMs);
  return (
    <button type="button" className="pace-chip" data-pace={enabled ? pace : "off"} aria-pressed={enabled} onClick={onToggle}
      title={enabled ? "Hide pace" : "Show pace against real test timing"}>
      <span>{enabled ? TEXT[pace] : "Timed"}</span>
      {enabled && pace !== "start" && <span className="pace-diff">{diffMs >= 0 ? "+" : "−"}{clock(Math.abs(diffMs))}</span>}
    </button>
  );
}
