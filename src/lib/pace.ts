/** Pacing for timed practice. Pure: safe on server and client. */
import type { Difficulty, Section } from "./types";

/** Real test pace: Reading and Writing is 32 minutes for 27 questions, Math is 35 minutes for 22. */
const BASE_SECONDS: Record<Section, number> = { rw: Math.round((32 * 60) / 27), math: Math.round((35 * 60) / 22) };
const DIFF_FACTOR: Record<Difficulty, number> = { E: 0.8, M: 1, H: 1.25 };

export function targetSeconds(section: Section, difficulty: Difficulty) {
  return Math.round(BASE_SECONDS[section] * DIFF_FACTOR[difficulty]);
}

export type PaceItem = { section?: Section; difficulty: Difficulty };

/** Time budget for the first `count` questions of a set, in milliseconds. */
export function budgetMs(items: readonly PaceItem[], count = items.length) {
  return items.slice(0, count).reduce((t, it) => t + targetSeconds(it.section ?? "math", it.difficulty) * 1000, 0);
}

export type Pace = "start" | "ahead" | "on" | "behind";

/** Compare time spent on the questions finished so far with the time they were budgeted. */
export function paceStatus(items: readonly PaceItem[], done: number, spentMs: number): { pace: Pace; diffMs: number } {
  if (done <= 0) return { pace: "start", diffMs: 0 };
  const diff = budgetMs(items, done) - spentMs; // positive = time in hand
  const slack = Math.max(15_000, budgetMs(items, done) * 0.1);
  return { pace: diff > slack ? "ahead" : diff < -slack ? "behind" : "on", diffMs: diff };
}

export function clock(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
