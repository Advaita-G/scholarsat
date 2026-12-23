import { BY_ID, isCorrect } from "@/lib/bank";
import { getUser } from "@/lib/auth";
import { getClass, recordAnswer } from "@/lib/classroom";
import { cleanNickname, isClassCode, isStudentId } from "@/lib/classroom-core";
import { db } from "@/lib/db";
import { bad, json, practiceRateLimited } from "@/lib/http";

/** A student answers a question in a class. Replies like /api/attempt so the practice player can use it as is. */
export async function POST(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const user = await getUser();
  const limited = practiceRateLimited(req, user?.id);
  if (limited) return limited;
  const { code } = await params;
  const cls = isClassCode(code) ? getClass(code) : null;
  if (!cls) return bad("Class not found", 404);
  const body = await req.json().catch(() => ({}));
  const id = String(body?.id ?? "");
  const q = BY_ID.get(id);
  if (!q || !cls.ids.includes(id)) return bad("That question is not in this class", 404);
  const response = String(body.response ?? "").slice(0, 20);
  if (!response) return bad("No answer given");
  const studentId = body.studentId, nickname = cleanNickname(body.nickname);
  if (!isStudentId(studentId) || !nickname) return bad("Add your name to join this class");
  const correct = isCorrect(q, response);
  const t = Number(body.timeMs);
  const timeMs = Number.isFinite(t) ? Math.min(Math.max(0, Math.round(t)), 3_600_000) : null;
  if (!recordAnswer(code, { studentId, nickname, questionId: id, response, correct, timeMs })) return bad("This class is full.", 409);
  if (user) {
    db.prepare("INSERT INTO attempts (user_id, question_id, response, correct, time_ms, source, created_at) VALUES (?, ?, ?, ?, ?, 'practice', ?)").run(user.id, id, response, correct ? 1 : 0, timeMs, Date.now());
  }
  return json({ correct, answer: q.answer, explanation: q.explanation, saved: !!user });
}
