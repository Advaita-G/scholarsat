/** Storage format and queue rules for offline practice. Pure: no browser objects, so it can be tested. */
import type { Question } from "./types";

export type Pack = { section: "rw" | "math"; savedAt: number; questions: Question[] };
export type QueuedAnswer = { id: string; response: string; timeMs: number; at: number };

export const PACK_KEY = "ss_offline_pack";
export const QUEUE_KEY = "ss_offline_queue";
export const MAX_QUEUE = 500;

export function parsePack(raw: string | null): Pack | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as Partial<Pack>;
    if ((p.section !== "rw" && p.section !== "math") || !Array.isArray(p.questions) || typeof p.savedAt !== "number") return null;
    const questions = p.questions.filter((q) => q && typeof q.id === "string" && typeof q.stem === "string" && typeof q.answer === "string" && (q.type === "mcq" || q.type === "spr"));
    return questions.length ? { section: p.section, savedAt: p.savedAt, questions } : null;
  } catch {
    return null;
  }
}

export function parseQueue(raw: string | null): QueuedAnswer[] {
  if (!raw) return [];
  try {
    const q = JSON.parse(raw);
    return Array.isArray(q) ? q.filter((a) => a && typeof a.id === "string" && typeof a.response === "string").slice(-MAX_QUEUE) : [];
  } catch {
    return [];
  }
}

/** A server answer that will never succeed on retry (the question is gone, the answer was rejected) is dropped, not retried forever. */
export const shouldRetry = (status: number) => status === 0 || status === 429 || status >= 500;
