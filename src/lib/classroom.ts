import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { db } from "./db";
import { CLASS_MAX_QUESTIONS, CLASS_MAX_STUDENTS, codeFrom, summarize, type AnswerRow } from "./classroom-core";

let ready = false;
function ensure() {
  if (ready) return;
  db.exec(`
    CREATE TABLE IF NOT EXISTS classes (
      code TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      ids TEXT NOT NULL,
      key_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS class_answers (
      code TEXT NOT NULL REFERENCES classes(code) ON DELETE CASCADE,
      student_id TEXT NOT NULL,
      nickname TEXT NOT NULL,
      question_id TEXT NOT NULL,
      response TEXT NOT NULL,
      correct INTEGER NOT NULL,
      time_ms INTEGER,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (code, student_id, question_id)
    );
  `);
  ready = true;
}

const hash = (key: string) => createHash("sha256").update(key).digest("hex");

export function createClass(title: string, ids: string[]) {
  ensure();
  const clean = [...new Set(ids)].slice(0, CLASS_MAX_QUESTIONS);
  const teacherKey = randomBytes(18).toString("hex");
  for (let tries = 0; tries < 8; tries++) {
    const code = codeFrom(randomBytes(6));
    try {
      db.prepare("INSERT INTO classes (code, title, ids, key_hash, created_at) VALUES (?, ?, ?, ?, ?)").run(code, title.slice(0, 80), JSON.stringify(clean), hash(teacherKey), Date.now());
      return { code, teacherKey };
    } catch (e) {
      if (!String(e).includes("UNIQUE")) throw e;
    }
  }
  throw new Error("Could not make a class code");
}

export function getClass(code: string) {
  ensure();
  const row = db.prepare("SELECT code, title, ids, created_at FROM classes WHERE code = ?").get(code) as { code: string; title: string; ids: string; created_at: number } | undefined;
  return row ? { code: row.code, title: row.title, ids: JSON.parse(row.ids) as string[], createdAt: row.created_at } : null;
}

export function teacherKeyOk(code: string, key: string) {
  ensure();
  const row = db.prepare("SELECT key_hash FROM classes WHERE code = ?").get(code) as { key_hash: string } | undefined;
  if (!row || !key) return false;
  const a = Buffer.from(row.key_hash), b = Buffer.from(hash(key));
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Saves a student's answer (their first answer to a question counts). Returns false when the class is full. */
export function recordAnswer(code: string, a: { studentId: string; nickname: string; questionId: string; response: string; correct: boolean; timeMs: number | null }) {
  ensure();
  const known = db.prepare("SELECT 1 FROM class_answers WHERE code = ? AND student_id = ? LIMIT 1").get(code, a.studentId);
  if (!known) {
    const n = (db.prepare("SELECT COUNT(DISTINCT student_id) n FROM class_answers WHERE code = ?").get(code) as { n: number }).n;
    if (n >= CLASS_MAX_STUDENTS) return false;
  }
  db.prepare(
    `INSERT INTO class_answers (code, student_id, nickname, question_id, response, correct, time_ms, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(code, student_id, question_id) DO UPDATE SET nickname = excluded.nickname`,
  ).run(code, a.studentId, a.nickname, a.questionId, a.response, a.correct ? 1 : 0, a.timeMs, Date.now());
  return true;
}

export function classResults(code: string, ids: string[]) {
  ensure();
  const rows = db.prepare("SELECT student_id, nickname, question_id, correct, time_ms FROM class_answers WHERE code = ?").all(code) as AnswerRow[];
  return summarize(rows, ids);
}
