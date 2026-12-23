import { test } from "node:test";
import assert from "node:assert/strict";
import { coachMove } from "../src/lib/coach";
import type { DailyPlan } from "../src/lib/daily-plan";
import { lostHeadline, lostPoints, paceByModule, skillBreakdown, type ReportRow } from "../src/lib/report";
import { gradeResponse } from "../src/lib/grade";
import { addFeedback, isAdminEmail, openFeedback, parseFeedback, resolveFeedback } from "../src/lib/feedback";
import type { Db } from "../src/lib/miss-store";
import { cleanNickname, codeFrom, csvCell, isClassCode, resultsCsv, summarize } from "../src/lib/classroom-core";
import { cleanSquadName, dayCounts, shortName, squadStreak } from "../src/lib/squads-core";
import { allSkills, slugify } from "../src/lib/skills";
import { TAXONOMY } from "../src/lib/types";

const plan = (steps: number, allDone = false): DailyPlan => ({
  steps: Array.from({ length: steps }, (_, i) => ({ id: (["review", "drill", "daily"] as const)[i], title: `Step ${i + 1}`, detail: "why", minutes: 5, href: `/s${i}` })),
  minutes: steps * 5, questionsToday: 10, allDone,
});
const base = { plan: plan(2), daysToTest: 60, daysSinceTest: null, openTestId: null, answeredTotal: 50 };

test("coach: open test first, then warm-up, then mock window, then the plan", () => {
  assert.equal(coachMove({ ...base, openTestId: 7 }).href, "/tests/7");
  assert.equal(coachMove({ ...base, answeredTotal: 0 }).kind, "warm-up");
  assert.equal(coachMove({ ...base, daysToTest: 10 }).kind, "mock-test");
  assert.equal(coachMove({ ...base, daysToTest: 10, daysSinceTest: 3 }).kind, "plan");
  assert.equal(coachMove({ ...base, daysToTest: 10, daysSinceTest: 9 }).kind, "mock-test");
  assert.equal(coachMove({ ...base, daysToTest: 40 }).kind, "plan");
  assert.equal(coachMove({ ...base, daysToTest: -2 }).kind, "plan");
  const m = coachMove(base);
  assert.deepEqual([m.label, m.after], ["Step 1", 1]);
  assert.equal(coachMove({ ...base, plan: plan(0, true) }).kind, "bonus");
  assert.match(coachMove({ ...base, plan: plan(0, true) }).label, /done/);
  assert.match(coachMove({ ...base, daysToTest: 0 }).why, /today/);
});

const row = (o: Partial<ReportRow>): ReportRow => ({ mi: 0, qid: "q", section: "rw", skill: "Transitions", difficulty: "M", answered: true, ok: true, ...o });
test("report: lost points are bucketed and the headline names the biggest", () => {
  const rows = [row({ ok: false, difficulty: "E" }), row({ ok: false, difficulty: "M" }), row({ ok: false, difficulty: "H" }), row({ ok: false, answered: false }), row({})];
  assert.deepEqual(lostPoints(rows), { omitted: 1, easy: 1, medium: 1, hard: 1, total: 4 });
  assert.match(lostHeadline(lostPoints(rows)), /easy and medium/);
  assert.match(lostHeadline(lostPoints([row({ ok: false, answered: false }), row({ ok: false, answered: false })])), /Left blank/);
  assert.match(lostHeadline(lostPoints([row({})])), /No missed/);
});
test("report: pace flags tight, fast and unknown modules", () => {
  const t0 = 1_000_000;
  const p = paceByModule([
    { startedAt: t0, submittedAt: t0 + 32 * 60_000, minutes: 32, questions: 27 },
    { startedAt: t0, submittedAt: t0 + 10 * 60_000, minutes: 32, questions: 27 },
    { startedAt: t0, submittedAt: t0 + 25 * 60_000, minutes: 35, questions: 22 },
    { startedAt: null, submittedAt: null, minutes: 35, questions: 22 },
  ]);
  assert.deepEqual(p.map((x) => x.status), ["tight", "fast", "ok", "unknown"]);
  assert.equal(p[2].secPerQuestion, Math.round((25 * 60) / 22));
});
test("report: skills sorted weakest first and tiny samples dropped", () => {
  const rows = [row({ skill: "A", ok: true }), row({ skill: "A", ok: false }), row({ skill: "B", ok: false }), row({ skill: "B", ok: false }), row({ skill: "C", ok: false })];
  assert.deepEqual(skillBreakdown(rows).map((s) => s.skill), ["B", "A"]);
});

test("grade: same rules the server uses", () => {
  assert.ok(gradeResponse({ type: "mcq", answer: "B" }, " b "));
  assert.ok(!gradeResponse({ type: "mcq", answer: "B" }, "C"));
  assert.ok(gradeResponse({ type: "spr", answer: "0.5" }, "1/2"));
  assert.ok(gradeResponse({ type: "spr", answer: "2/3" }, ".667"));
  assert.ok(gradeResponse({ type: "spr", answer: "2/3" }, "0.6667"));
  assert.ok(!gradeResponse({ type: "spr", answer: "2/3" }, "0.7"));
  assert.ok(!gradeResponse({ type: "spr", answer: "4" }, "abc"));
  assert.ok(!gradeResponse({ type: "spr", answer: "4" }, "1/0"));
});

async function open(): Promise<Db> {
  const better = "better-sqlite3", builtin = "node:sqlite";
  try {
    const mod = await import(better);
    return new mod.default(":memory:") as Db;
  } catch {
    const { DatabaseSync } = await import(builtin);
    return new DatabaseSync(":memory:") as Db;
  }
}
test("feedback: validation, duplicates and grouping", async () => {
  const known = (id: string) => id === "q1" || id === "q2";
  assert.equal(parseFeedback({ questionId: "zz", kind: "unclear" }, known), "Unknown question");
  assert.equal(parseFeedback({ questionId: "q1", kind: "nope" }, known), "Choose what is wrong");
  assert.equal(parseFeedback({ questionId: "q1", kind: "suggest", note: "short" }, known), "Write your explanation (at least a sentence)");
  const ok = parseFeedback({ questionId: "q1", kind: "wrong-answer", note: "  A  is\n right " }, known);
  assert.deepEqual(ok, { questionId: "q1", kind: "wrong-answer", note: "A is right" });
  assert.equal((parseFeedback({ questionId: "q1", kind: "unclear", note: "x".repeat(5000) }, known) as { note: string }).note.length, 600);

  const db = await open();
  assert.equal(addFeedback(db, ok as never, 5, 1), "saved");
  assert.equal(addFeedback(db, ok as never, 5, 2), "duplicate");
  assert.equal(addFeedback(db, ok as never, 6, 3), "saved");
  assert.equal(addFeedback(db, ok as never, null, 4), "saved");
  assert.equal(addFeedback(db, { questionId: "q2", kind: "unclear", note: "" }, 5, 5), "saved");
  const g = openFeedback(db);
  assert.deepEqual(g.map((x) => [x.questionId, x.reports]), [["q1", 3], ["q2", 1]]);
  resolveFeedback(db, "q1", 9);
  assert.deepEqual(openFeedback(db).map((x) => x.questionId), ["q2"]);
  assert.equal(addFeedback(db, ok as never, 5, 10), "saved"); // resolved reports no longer block a new one
});
test("feedback: admin list is case-insensitive and empty by default", () => {
  assert.ok(isAdminEmail("Me@x.org", " me@x.org , you@x.org"));
  assert.ok(!isAdminEmail("me@x.org", ""));
  assert.ok(!isAdminEmail(null, "me@x.org"));
});

test("classroom: codes, nicknames and csv safety", () => {
  const code = codeFrom(new Uint8Array([0, 1, 2, 3, 250, 255]));
  assert.ok(isClassCode(code), code);
  assert.ok(!isClassCode("abc123") && !isClassCode("ABCDE0") && !isClassCode("ABCDE"));
  assert.equal(cleanNickname("  <b>Sam</b>   Lee  "), "bSam/b Lee");
  assert.equal(cleanNickname("x".repeat(60)).length, 24);
  assert.equal(csvCell("=HYPERLINK(1)"), "'=HYPERLINK(1)");
  assert.equal(csvCell('a,"b"'), '"a,""b"""');
  assert.equal(csvCell(null), "");
});
test("classroom: results table and hardest questions", () => {
  const ids = ["a", "b", "c"];
  const r = (s: string, n: string, q: string, c: number, t: number | null = 20000) => ({ student_id: s, nickname: n, question_id: q, correct: c, time_ms: t });
  const out = summarize([r("s1", "Zed", "a", 1), r("s1", "Zed", "b", 0), r("s1", "Zed", "c", 1), r("s2", "Amy", "a", 0), r("s2", "Amy", "b", 0, null), r("s3", "Bo", "a", 1), r("s9", "Old", "zzz", 1)], ids);
  assert.deepEqual(out.students.map((s) => [s.nickname, s.answered, s.correct, s.done]), [["Amy", 2, 0, false], ["Bo", 1, 1, false], ["Zed", 3, 2, true]]);
  assert.equal(out.started, 3);
  assert.equal(out.finished, 1);
  assert.deepEqual(out.hardest.map((h) => [h.number, h.pct]), [[2, 0]]);
  assert.equal(out.students[0].avgSec, 20); // only the timed answer counts
  assert.equal(out.students[2].avgSec, 20);
  const csv = resultsCsv(out.students, 3);
  assert.match(csv, /^Student,Answered,Correct,Percent,Avg seconds per question\r\nAmy,2,0,0%,20\r\n/);
});

test("squads: names, day rule and team streak", () => {
  assert.equal(shortName("Maya Chen"), "Maya C.");
  assert.equal(shortName("  Prince "), "Prince");
  assert.equal(shortName(""), "Student");
  assert.equal(cleanSquadName(" <i>Study</i>  crew "), "iStudy/i crew");
  assert.ok(dayCounts(1, 2) && dayCounts(2, 3) && !dayCounts(1, 3) && !dayCounts(0, 1) && dayCounts(1, 1));
  const today = 100;
  const a = new Set([100, 99, 98, 96]);
  const b = new Set([99, 98, 97, 96]);
  const c = new Set([100]);
  // 3 members: a day counts with 2 or more. 100: a,c  99: a,b  98: a,b  97: b only  96: a,b
  assert.deepEqual(squadStreak([a, b, c], today), { current: 3, longest: 3 });
  assert.deepEqual(squadStreak([], today), { current: 0, longest: 0 });
  assert.equal(squadStreak([new Set([99])], today).current, 1); // today not over yet
});

test("skills: every skill has a unique, url-safe slug", () => {
  const all = allSkills();
  const n = Object.values(TAXONOMY).flat().reduce((t, d) => t + d.skills.length, 0);
  assert.equal(all.length, n);
  assert.equal(new Set(all.map((s) => s.slug)).size, n);
  for (const s of all) assert.match(s.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  assert.equal(slugify("Form, Structure, and Sense"), "form-structure-and-sense");
});

import { MAX_QUEUE, parsePack, parseQueue, shouldRetry } from "../src/lib/offline-pack";
test("offline pack: only well-formed packs and queues are accepted", () => {
  const q = { id: "a1", stem: "s", answer: "B", type: "mcq" };
  assert.equal(parsePack(null), null);
  assert.equal(parsePack("not json"), null);
  assert.equal(parsePack(JSON.stringify({ section: "art", savedAt: 1, questions: [q] })), null);
  assert.equal(parsePack(JSON.stringify({ section: "rw", savedAt: 1, questions: [] })), null);
  const p = parsePack(JSON.stringify({ section: "rw", savedAt: 1, questions: [q, { id: 5 }, null, { ...q, id: "a2", type: "weird" }] }));
  assert.deepEqual(p?.questions.map((x) => x.id), ["a1"]);
  assert.deepEqual(parseQueue("{}"), []);
  assert.deepEqual(parseQueue(JSON.stringify([{ id: "a", response: "B", timeMs: 1, at: 1 }, { id: 3 }])).map((a) => a.id), ["a"]);
  assert.equal(parseQueue(JSON.stringify(Array.from({ length: MAX_QUEUE + 50 }, (_, i) => ({ id: "q" + i, response: "A", timeMs: 1, at: i })))).length, MAX_QUEUE);
  assert.ok(shouldRetry(0) && shouldRetry(429) && shouldRetry(503) && !shouldRetry(400) && !shouldRetry(404));
});
