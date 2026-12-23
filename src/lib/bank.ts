import "server-only";
import raw from "@/data/questions.json";
import type { Difficulty, Question, Section } from "./types";
import { gradeResponse } from "./grade";

export const QUESTIONS = raw as Question[];
export const BY_ID = new Map(QUESTIONS.map((q) => [q.id, q]));

export type PublicQuestion = Omit<Question, "answer" | "explanation">;
export function toPublic(q: Question): PublicQuestion {
  const { answer: _a, explanation: _e, ...rest } = q;
  void _a;
  void _e;
  return rest;
}

export type Filters = { section?: Section; domain?: string; skill?: string; difficulty?: Difficulty[] };

export function filterQuestions(f: Filters) {
  return QUESTIONS.filter(
    (q) =>
      (!f.section || q.section === f.section) &&
      (!f.domain || q.domain === f.domain) &&
      (!f.skill || q.skill === f.skill) &&
      (!f.difficulty?.length || f.difficulty.includes(q.difficulty)),
  );
}

/** SAT-style grading: type-in answers accept any equivalent fraction or decimal (decimals may be rounded/truncated to fill the grid). */
export function isCorrect(q: Question, response: string): boolean {
  return gradeResponse(q, response);
}

export function counts() {
  const total = QUESTIONS.length;
  const bySection = { math: 0, rw: 0 } as Record<Section, number>;
  const bySkill: Record<string, number> = {};
  const byDomain: Record<string, number> = {};
  for (const q of QUESTIONS) {
    bySection[q.section]++;
    bySkill[q.skill] = (bySkill[q.skill] ?? 0) + 1;
    byDomain[q.domain] = (byDomain[q.domain] ?? 0) + 1;
  }
  return { total, bySection, bySkill, byDomain };
}

export const DAY_MS = 86_400_000;

/** Deterministic daily question so everyone sees the same one each day. */
export function dailyQuestion(section: Section, day = utcDay()): Question {
  // Multiple choice only: the daily question is a poll on which answer people pick.
  // Votes store the UTC day and section, so the poll must keep its original ordered pool.
  const pool = QUESTIONS.filter(q => !q.collection && q.section === section && q.type === "mcq" && q.difficulty !== "E");
  return pool[(day * 2654435761) % pool.length];
}

/** Whole UTC days since the epoch. The daily question and its poll roll over at 00:00 UTC for everyone. */
export function utcDay(date = new Date()) {
  return Math.floor(date.getTime() / DAY_MS);
}
