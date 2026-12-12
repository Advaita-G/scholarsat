import { test } from "node:test";
import assert from "node:assert/strict";
import { assistantSystemPrompt, matchTopic, recentTurns, SUGGESTIONS, topics } from "../src/lib/site-assistant";

const list = topics({ questions: 4321, skills: 40, testQuestions: 98, testLength: "2 h 14 min" });
const id = (s: string) => matchTopic(s, list)?.id ?? null;

test("common questions land on the right topic", () => {
  assert.equal(id("is this free?"), "free");
  assert.equal(id("Do I have to pay anything"), "free");
  assert.equal(id("how much does it cost"), "free");
  assert.equal(id("do I need to sign up"), "account");
  assert.equal(id("are there full length timed mock exams"), "tests");
  assert.equal(id("does the AI tutor need an api key?"), "tutor");
  assert.equal(id("what happens to my wrong answers"), "review");
  assert.equal(id("do you have vocab flashcards"), "vocab");
  assert.equal(id("how is my predicted score calculated"), "score");
  assert.equal(id("who made this"), "who");
});

test("every suggestion chip gets its own matching answer", () => {
  const ids = SUGGESTIONS.map(id);
  assert.ok(ids.every(Boolean));
  assert.equal(new Set(ids).size, SUGGESTIONS.length);
});

test("off-topic or empty messages match nothing", () => {
  assert.equal(id("what's the weather in Paris"), null);
  assert.equal(id("   "), null);
  assert.equal(id("???"), null);
});

test("answers use the real numbers and every link is internal or codestarters.org", () => {
  assert.match(list.find((t) => t.id === "questions")!.answer, /4,321 questions across 40 skills/);
  assert.match(list.find((t) => t.id === "tests")!.answer, /98 questions in 2 h 14 min/);
  for (const t of list) for (const l of t.links ?? []) assert.ok(l.href.startsWith("/") || l.href === "https://codestarters.org", l.href);
  assert.equal(new Set(list.map((t) => t.id)).size, list.length);
});

test("the AI prompt carries the facts and the guardrails", () => {
  const p = assistantSystemPrompt(list);
  assert.match(p, /Do not invent/);
  assert.match(p, /Do not solve specific practice questions/);
  assert.ok(p.includes("4,321 questions"));
});

test("only the latest turns are sent", () => {
  const msgs = Array.from({ length: 20 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: String(i) }) as const);
  const r = recentTurns([...msgs], 8);
  assert.equal(r.length, 8);
  assert.equal(r[7].content, "19");
});
