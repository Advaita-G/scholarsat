/** Turns a finished mock test into what a student can act on: where the points went, pacing and weak skills. Pure. */
import type { Difficulty, Section } from "./types";

export type ReportRow = { mi: number; qid: string; section: Section; skill: string; difficulty: Difficulty; answered: boolean; ok: boolean };
export type ModuleClock = { startedAt: number | null; submittedAt: number | null; minutes: number; questions: number };

export type Lost = { omitted: number; easy: number; medium: number; hard: number; total: number };
export type Pace = { mi: number; usedMin: number | null; allowedMin: number; secPerQuestion: number | null; status: "fast" | "ok" | "tight" | "unknown" };

export function lostPoints(rows: readonly ReportRow[]): Lost {
  const l: Lost = { omitted: 0, easy: 0, medium: 0, hard: 0, total: 0 };
  for (const r of rows) {
    if (r.ok) continue;
    l.total++;
    if (!r.answered) l.omitted++;
    else if (r.difficulty === "E") l.easy++;
    else if (r.difficulty === "M") l.medium++;
    else l.hard++;
  }
  return l;
}

/** One sentence on the biggest source of lost points, with the fix that usually works. */
export function lostHeadline(l: Lost): string {
  if (l.total === 0) return "No missed questions. Nothing to fix here.";
  const parts: [number, string][] = [
    [l.omitted, "Left blank: guess when time is short, since there is no penalty."],
    [l.easy + l.medium, "Missed on easy and medium questions: these are the fastest points to win back. Slow down and re-read the question."],
    [l.hard, "Missed on hard questions: review the explanations, then drill the skill."],
  ];
  const top = [...parts].sort((a, b) => b[0] - a[0])[0];
  return top[1];
}

export function paceByModule(clocks: readonly ModuleClock[]): Pace[] {
  return clocks.map((c, mi) => {
    if (!c.startedAt || !c.submittedAt || c.submittedAt < c.startedAt) return { mi, usedMin: null, allowedMin: c.minutes, secPerQuestion: null, status: "unknown" as const };
    const ms = c.submittedAt - c.startedAt;
    const ratio = ms / (c.minutes * 60_000);
    return {
      mi,
      usedMin: Math.round((ms / 60_000) * 10) / 10,
      allowedMin: c.minutes,
      secPerQuestion: c.questions ? Math.round(ms / 1000 / c.questions) : null,
      status: ratio >= 0.95 ? ("tight" as const) : ratio <= 0.6 ? ("fast" as const) : ("ok" as const),
    };
  });
}

export const PACE_NOTE: Record<Pace["status"], string> = {
  tight: "Used nearly all the time. Practice timed sets to speed up.",
  fast: "Finished early. Use spare minutes to check your work.",
  ok: "Good use of the time.",
  unknown: "",
};

export function skillBreakdown(rows: readonly ReportRow[], minSeen = 2) {
  const by = new Map<string, { skill: string; section: Section; right: number; n: number }>();
  for (const r of rows) {
    const s = by.get(r.skill) ?? by.set(r.skill, { skill: r.skill, section: r.section, right: 0, n: 0 }).get(r.skill)!;
    s.n++;
    if (r.ok) s.right++;
  }
  return [...by.values()].filter((s) => s.n >= minSeen).sort((a, b) => a.right / a.n - b.right / b.n || b.n - a.n);
}

export function scoreShareText(p: { total: number; rw: number; math: number; goal: number | null }) {
  return `I scored an estimated ${p.total} (${p.rw} Reading and Writing, ${p.math} Math) on a free ScholarSAT practice test${p.goal ? `, aiming for ${p.goal}` : ""}. Try one, no account needed.`;
}
