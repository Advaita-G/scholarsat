/**
 * Reports about question quality: a wrong answer key, an unclear stem, a better explanation.
 * Takes the database as an argument so it can be tested with a throwaway one. The table is created on first use.
 */
import type { Db } from "./miss-store";
import { FEEDBACK_KINDS, MAX_NOTE, type FeedbackKind } from "./feedback-kinds";

export { FEEDBACK_KINDS, MAX_NOTE, type FeedbackKind } from "./feedback-kinds";

export type FeedbackInput = { questionId: string; kind: FeedbackKind; note: string };

/** Validates a request body. Returns the clean input or an error message. */
export function parseFeedback(body: unknown, known: (id: string) => boolean): FeedbackInput | string {
  if (!body || typeof body !== "object") return "Bad request";
  const b = body as Record<string, unknown>;
  const questionId = String(b.questionId ?? "");
  if (!known(questionId)) return "Unknown question";
  const kind = FEEDBACK_KINDS.find((k) => k.id === b.kind)?.id;
  if (!kind) return "Choose what is wrong";
  const note = String(b.note ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_NOTE);
  if (kind === "suggest" && note.length < 10) return "Write your explanation (at least a sentence)";
  return { questionId, kind, note };
}

const ready = new WeakSet<object>();
export function ensureFeedbackTable(db: Db) {
  if (ready.has(db)) return;
  db.exec(`
    CREATE TABLE IF NOT EXISTS question_feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      note TEXT NOT NULL,
      user_id INTEGER,
      created_at INTEGER NOT NULL,
      resolved_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS question_feedback_q ON question_feedback(question_id);
  `);
  ready.add(db);
}

/** Saves a report. A person who sends the same kind of report about the same question twice is not counted twice. */
export function addFeedback(db: Db, f: FeedbackInput, userId: number | null, now = Date.now()): "saved" | "duplicate" {
  ensureFeedbackTable(db);
  if (userId !== null) {
    const dup = db.prepare("SELECT 1 FROM question_feedback WHERE user_id = ? AND question_id = ? AND kind = ? AND resolved_at IS NULL").get(userId, f.questionId, f.kind);
    if (dup) return "duplicate";
  }
  db.prepare("INSERT INTO question_feedback (question_id, kind, note, user_id, created_at) VALUES (?, ?, ?, ?, ?)").run(f.questionId, f.kind, f.note, userId, now);
  return "saved";
}

export type FeedbackGroup = { questionId: string; reports: number; kinds: Record<string, number>; notes: string[]; latest: number };

/** Open reports grouped by question, most-reported first. */
export function openFeedback(db: Db, limit = 100): FeedbackGroup[] {
  ensureFeedbackTable(db);
  const rows = db.prepare("SELECT question_id, kind, note, created_at FROM question_feedback WHERE resolved_at IS NULL ORDER BY created_at DESC").all() as { question_id: string; kind: string; note: string; created_at: number }[];
  const by = new Map<string, FeedbackGroup>();
  for (const r of rows) {
    const g = by.get(r.question_id) ?? by.set(r.question_id, { questionId: r.question_id, reports: 0, kinds: {}, notes: [], latest: 0 }).get(r.question_id)!;
    g.reports++;
    g.kinds[r.kind] = (g.kinds[r.kind] ?? 0) + 1;
    if (r.note && g.notes.length < 5) g.notes.push(r.note);
    g.latest = Math.max(g.latest, r.created_at);
  }
  return [...by.values()].sort((a, b) => b.reports - a.reports || b.latest - a.latest).slice(0, limit);
}

export function resolveFeedback(db: Db, questionId: string, now = Date.now()) {
  ensureFeedbackTable(db);
  db.prepare("UPDATE question_feedback SET resolved_at = ? WHERE question_id = ? AND resolved_at IS NULL").run(now, questionId);
}

export function isAdminEmail(email: string | null | undefined, env = process.env.ADMIN_EMAILS ?? "") {
  if (!email) return false;
  return env.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean).includes(email.toLowerCase());
}
