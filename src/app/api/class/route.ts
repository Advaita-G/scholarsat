import { filterQuestions, BY_ID } from "@/lib/bank";
import { createClass } from "@/lib/classroom";
import { CLASS_MAX_QUESTIONS } from "@/lib/classroom-core";
import { bad, clientIp, json, rateLimit } from "@/lib/http";
import { practiceOrder } from "@/lib/practice-order";
import { TAXONOMY, type Difficulty } from "@/lib/types";

/** Makes a class: a fixed question set, a student link and a private teacher link. No accounts needed. */
export async function POST(req: Request) {
  if (!rateLimit("class:create:" + clientIp(req), 8, 600_000)) return bad("Too many classes created. Wait a few minutes.", 429);
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return bad("Bad request");
  const b = body as Record<string, unknown>;
  const title = String(b.title ?? "").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 80) || "Class practice";

  let ids: string[] = [];
  if (Array.isArray(b.ids)) {
    ids = [...new Set(b.ids.map(String))].filter((id) => BY_ID.has(id)).slice(0, CLASS_MAX_QUESTIONS);
  } else {
    const section = b.section === "math" ? "math" : b.section === "rw" ? "rw" : null;
    if (!section) return bad("Choose Math or Reading and Writing");
    const skill = typeof b.skill === "string" && b.skill ? b.skill : undefined;
    if (skill && !TAXONOMY[section].some((d) => d.skills.includes(skill))) return bad("Unknown skill");
    const difficulty = typeof b.difficulty === "string" ? ([...b.difficulty].filter((d) => "EMH".includes(d)) as Difficulty[]) : undefined;
    const count = Math.min(CLASS_MAX_QUESTIONS, Math.max(3, Math.floor(Number(b.count) || 10)));
    ids = practiceOrder(filterQuestions({ section, skill, difficulty }), Math.random, count);
  }
  if (ids.length < 1) return bad("No questions matched. Try a wider choice.");
  const { code, teacherKey } = createClass(title, ids);
  return json({ code, teacherKey, title, count: ids.length });
}
