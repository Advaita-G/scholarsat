import { test } from "node:test";
import assert from "node:assert/strict";
import { scorePath } from "../src/lib/score-path";
import { budgetMs, clock, paceStatus, targetSeconds } from "../src/lib/pace";
import { weakDrill, drillHref } from "../src/lib/drill";
import { buildDailyPlan } from "../src/lib/daily-plan";
import { buildCalendar, streaks, weekday } from "../src/lib/calendar";
import { challengePath, progressText } from "../src/lib/share";
import { patternAdvice } from "../src/lib/miss-reasons";

const NOW = new Date(2026, 11, 21); // Dec 21 2026, local

test("score path: goal, data and date states", () => {
  assert.equal(scorePath({ current: 1100, goal: null, testDate: null, now: NOW }).status, "no-goal");
  assert.equal(scorePath({ current: null, goal: 1400, testDate: null, now: NOW }).status, "no-data");
  assert.equal(scorePath({ current: 1450, goal: 1400, testDate: "2027-03-13", now: NOW }).status, "reached");
  assert.equal(scorePath({ current: 1100, goal: 1400, testDate: null, now: NOW }).status, "no-date");
  assert.equal(scorePath({ current: 1100, goal: 1400, testDate: "2026-12-01", now: NOW }).status, "past");
});

test("score path: points per week and how hard that is", () => {
  const p = scorePath({ current: 1200, goal: 1300, testDate: "2027-03-13", now: NOW }); // 82 days ≈ 11.7 weeks
  assert.equal(p.gap, 100);
  assert.ok(p.perWeek! > 8 && p.perWeek! < 9, String(p.perWeek));
  assert.equal(p.status, "on-track");
  assert.equal(scorePath({ current: 1000, goal: 1400, testDate: "2027-01-21", now: NOW }).status, "behind"); // 31 days
  assert.equal(scorePath({ current: 1200, goal: 1300, testDate: "2026-12-22", now: NOW }).perWeek, 100); // never divides by less than a week
});

test("score path: trend from mock tests", () => {
  assert.equal(scorePath({ current: 1200, goal: 1300, testDate: null, history: [1100], now: NOW }).trend, null);
  assert.equal(scorePath({ current: 1200, goal: 1300, testDate: null, history: [1100, 1150, 1230], now: NOW }).trend, 130);
});

test("pace: targets follow the real test pace", () => {
  assert.equal(targetSeconds("rw", "M"), 71);
  assert.equal(targetSeconds("math", "M"), 95);
  assert.ok(targetSeconds("math", "H") > targetSeconds("math", "E"));
  const items = [{ section: "rw" as const, difficulty: "M" as const }, { section: "rw" as const, difficulty: "M" as const }];
  assert.equal(budgetMs(items), 142_000);
});

test("pace: ahead, on pace, behind", () => {
  const items = Array.from({ length: 5 }, () => ({ section: "math" as const, difficulty: "M" as const }));
  assert.equal(paceStatus(items, 0, 0).pace, "start");
  assert.equal(paceStatus(items, 2, 100_000).pace, "ahead"); // budget 190 s
  assert.equal(paceStatus(items, 2, 190_000).pace, "on");
  assert.equal(paceStatus(items, 2, 260_000).pace, "behind");
  assert.equal(clock(125_000), "2:05");
  assert.equal(clock(-5), "0:00");
});

const QS = [
  ...["a1", "a2", "a3", "a4", "a5"].map((id) => ({ id, skill: "Algebra", section: "math" as const })),
  ...["b1", "b2", "b3"].map((id) => ({ id, skill: "Transitions", section: "rw" as const })),
  ...["c1", "c2"].map((id) => ({ id, skill: "Geometry", section: "math" as const })),
  { id: "d1", skill: "Inferences", section: "rw" as const },
];
const STATS = {
  Algebra: { section: "math" as const, seen: 6, correct: 2 },
  Transitions: { section: "rw" as const, seen: 5, correct: 3 },
  Geometry: { section: "math" as const, seen: 4, correct: 4 },
  Inferences: { section: "rw" as const, seen: 2, correct: 0 }, // too few answers to count
};

test("weak drill: weakest skills first, misses before new before known, alternating", () => {
  const d = weakDrill(STATS, QS, { answered: new Set(["a1", "a2"]), incorrect: new Set(["a2"]) }, { skills: 2, perSkill: 3, random: () => 0.5 })!;
  assert.deepEqual(d.skills, ["Algebra", "Transitions"]);
  assert.equal(d.ids[0], "a2"); // the miss comes first
  assert.equal(d.ids.length, 6);
  assert.deepEqual(d.ids.filter((_, i) => i % 2 === 0).every((id) => id.startsWith("a")), true); // alternates skills
  assert.ok(!d.ids.includes("a1") || d.ids.indexOf("a1") > d.ids.indexOf("a3")); // answered-correctly goes last
  assert.match(drillHref(d, { timed: "1" }), /^\/practice\/play\?ids=a2.*&timed=1$/);
});

test("weak drill: nothing to say without enough answers", () => {
  assert.equal(weakDrill({ X: { section: "math", seen: 1, correct: 0 } }, QS, { answered: new Set(), incorrect: new Set() }), null);
});

test("weak drill: near-twin questions are not served together", () => {
  const twins = [{ id: "t1", skill: "S", section: "math" as const, family: "f" }, { id: "t2", skill: "S", section: "math" as const, family: "f" }, { id: "t3", skill: "S", section: "math" as const }];
  const d = weakDrill({ S: { section: "math", seen: 5, correct: 1 } }, twins, { answered: new Set(), incorrect: new Set() }, { perSkill: 3 })!;
  assert.equal(d.ids.filter((id) => id === "t1" || id === "t2").length, 1);
});

test("daily plan: review first, then a drill that fits, then the daily question", () => {
  const drill = { href: (n: number) => `/drill?n=${n}`, available: 12, skills: ["Algebra", "Transitions"] };
  const p = buildDailyPlan({ studyMinutes: 30, dueIds: ["q1", "q2", "q3", "q4"], drill, dailyHref: "/daily/rw", answeredToday: 0 }); // goal 12
  assert.deepEqual(p.steps.map((s) => s.id), ["review", "drill", "daily"]);
  assert.equal(p.steps[2].href, "/daily/rw");
  assert.equal(p.steps[0].title, "Review 4 missed questions");
  assert.match(p.steps[0].href, /ids=q1,q2,q3,q4/);
  assert.equal(p.steps[1].href, "/drill?n=7"); // 12 - 4 review - 1 reserved for the daily question
  assert.ok(p.minutes > 0);
});

test("daily plan: skips what isn't there", () => {
  const p = buildDailyPlan({ studyMinutes: null, dueIds: [], drill: null, dailyHref: null, answeredToday: 20 });
  assert.deepEqual(p.steps, []);
  assert.equal(p.allDone, true);
  const q = buildDailyPlan({ studyMinutes: 15, dueIds: ["a"], drill: null, dailyHref: null, answeredToday: 0 });
  assert.equal(q.steps[0].title, "Review 1 missed question");
  assert.equal(q.allDone, false);
});

test("calendar: weekday and streaks", () => {
  assert.equal(weekday(Math.floor(Date.UTC(2026, 11, 21) / 86_400_000)), 0); // Monday
  const today = 100;
  assert.deepEqual(streaks(new Set([97, 98, 99, 100]), today), { current: 4, longest: 4 });
  assert.deepEqual(streaks(new Set([90, 91, 92, 93, 99]), today), { current: 1, longest: 4 });
  assert.deepEqual(streaks(new Set([80]), today), { current: 0, longest: 1 });
});

test("calendar: 12 weeks of 7 days ending this week, future days empty", () => {
  const today = Math.floor(Date.UTC(2026, 11, 23) / 86_400_000); // Wednesday
  const counts = new Map([[today, 10], [today - 1, 5], [today - 40, 1]]);
  const c = buildCalendar(counts, today);
  assert.equal(c.weeks.length, 12);
  assert.ok(c.weeks.every((w) => w.length === 7));
  assert.equal(c.weeks[11][2].day, today);
  assert.equal(c.weeks[11][2].level, 4);
  assert.equal(c.weeks[11][3].future, true);
  assert.equal(c.activeDays, 3);
  assert.equal(c.total, 16);
  assert.equal(c.currentStreak, 2);
  assert.ok(c.months.length >= 3);
});

test("share: challenge links keep only real ids, once, capped", () => {
  assert.equal(challengePath([]), null);
  assert.equal(challengePath(["<script>", "x y"]), null);
  assert.equal(challengePath(["abc123", "abc123", "def456"], "Hard set"), "/practice/play?ids=abc123%2Cdef456&title=Hard+set");
  const many = Array.from({ length: 100 }, (_, i) => "q" + String(i).padStart(3, "0"));
  assert.equal(decodeURIComponent(challengePath(many)!).split("ids=")[1].split("&")[0].split(",").length, 40);
  assert.match(progressText({ answered: 120, correct: 90, streak: 5, estimate: 1310, goal: 1400 }), /120 SAT questions.*75% right.*5-day streak.*estimated 1310 toward a 1400 goal/);
});

test("mistake pattern advice needs enough tagged misses", () => {
  assert.equal(patternAdvice({ misread: 1, careless: 1, rushed: 0, dont_know: 0 }), null);
  const a = patternAdvice({ misread: 1, careless: 6, rushed: 1, dont_know: 2 })!;
  assert.equal(a.reason, "careless");
  assert.equal(Math.round(a.share * 100), 60);
});
