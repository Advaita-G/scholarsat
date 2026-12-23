/** Classroom mode without student accounts: codes, nicknames and the teacher's results table. Pure. */

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
export const CLASS_MAX_QUESTIONS = 40;
export const CLASS_MAX_STUDENTS = 150;

export function codeFrom(bytes: Uint8Array, length = 6) {
  let s = "";
  for (let i = 0; i < length; i++) s += CODE_CHARS[bytes[i] % CODE_CHARS.length];
  return s;
}
export const isClassCode = (v: unknown): v is string => typeof v === "string" && /^[A-HJ-NP-Z2-9]{6}$/.test(v);

export function cleanNickname(v: unknown) {
  const s = String(v ?? "").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 24);
  return s;
}
export const isStudentId = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9-]{8,40}$/i.test(v);

export type AnswerRow = { student_id: string; nickname: string; question_id: string; correct: number; time_ms: number | null };
export type StudentSummary = { id: string; nickname: string; answered: number; correct: number; avgSec: number | null; done: boolean };
export type QuestionSummary = { id: string; n: number; right: number };

export function summarize(rows: readonly AnswerRow[], ids: readonly string[]) {
  const students = new Map<string, StudentSummary & { ms: number; timed: number }>();
  const questions = new Map<string, QuestionSummary>(ids.map((id) => [id, { id, n: 0, right: 0 }]));
  for (const r of rows) {
    const q = questions.get(r.question_id);
    if (!q) continue;
    const s = students.get(r.student_id) ?? students.set(r.student_id, { id: r.student_id, nickname: r.nickname, answered: 0, correct: 0, avgSec: null, done: false, ms: 0, timed: 0 }).get(r.student_id)!;
    s.nickname = r.nickname;
    s.answered++;
    s.correct += r.correct ? 1 : 0;
    if (r.time_ms !== null) { s.ms += r.time_ms; s.timed++; }
    q.n++;
    q.right += r.correct ? 1 : 0;
  }
  const list = [...students.values()].map((s) => ({
    id: s.id, nickname: s.nickname, answered: s.answered, correct: s.correct,
    avgSec: s.timed ? Math.round(s.ms / s.timed / 1000) : null,
    done: s.answered >= ids.length,
  }));
  list.sort((a, b) => a.nickname.localeCompare(b.nickname));
  const qs = ids.map((id) => questions.get(id)!);
  const finished = list.filter((s) => s.done);
  return {
    students: list,
    questions: qs,
    started: list.length,
    finished: finished.length,
    average: list.length && ids.length ? Math.round((list.reduce((t, s) => t + s.correct / ids.length, 0) / list.length) * 100) : null,
    /** question numbers (1-based) that under 50% of students who answered got right, hardest first */
    hardest: qs.map((q, i) => ({ number: i + 1, id: q.id, pct: q.n ? q.right / q.n : null, n: q.n }))
      .filter((q) => q.pct !== null && q.n >= 2 && q.pct < 0.5)
      .sort((a, b) => a.pct! - b.pct!),
  };
}

/** Cells starting with = + - @ are prefixed so a spreadsheet never runs a student's nickname as a formula. */
export function csvCell(v: string | number | null) {
  let s = v === null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export function resultsCsv(students: readonly StudentSummary[], total: number) {
  const head = ["Student", "Answered", "Correct", "Percent", "Avg seconds per question"];
  const rows = students.map((s) => [s.nickname, s.answered, s.correct, total ? Math.round((s.correct / total) * 100) + "%" : "", s.avgSec]);
  return [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
