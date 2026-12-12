import { test } from "node:test";
import assert from "node:assert/strict";
import { searchQuestions, searchTerms, snippet } from "../src/lib/search";
import type { Question } from "../src/lib/types";

const base: Pick<Question, "difficulty" | "type" | "choices" | "answer" | "explanation"> = { difficulty: "M", type: "mcq", choices: ["a", "b", "c", "d"], answer: "A", explanation: "secret reasoning" };
const pool: Question[] = [
  { ...base, id: "m1", section: "math", domain: "Algebra", skill: "Percentages", stem: "What is 20% of 50?" },
  { ...base, id: "m2", section: "math", domain: "Algebra", skill: "Linear equations", stem: "Solve \\(3x + 2 = 11\\) for x, as a percent of 10." },
  { ...base, id: "r1", section: "rw", domain: "Standard English Conventions", skill: "Transitions", passage: "The percent sign is old. ____", stem: "Which transition fits?" },
  { ...base, id: "t1", section: "math", domain: "Data", skill: "Tables", stem: "Use the table.", table: { headers: ["City", "Rainfall"], rows: [["Paris", 640]] } },
];

test("terms split on spaces, keep quoted phrases, drop one-letter noise", () => {
  assert.deepEqual(searchTerms('percent "linear equations" a'), ["linear equations", "percent"]);
  assert.deepEqual(searchTerms("   "), []);
  assert.equal(searchTerms("a b c d e f g h i j k l").length, 0);
  assert.deepEqual(searchTerms("x 2"), ["2"]);
});

test("skill matches outrank stem matches, which outrank body matches", () => {
  const ids = searchQuestions(pool, "percent").map((h) => h.q.id);
  assert.deepEqual(ids, ["m1", "m2", "r1"]);
});

test("every term must match", () => {
  assert.deepEqual(searchQuestions(pool, "percent transition").map((h) => h.q.id), ["r1"]);
  assert.deepEqual(searchQuestions(pool, "percent zebra"), []);
});

test("section filter, table text and phrase search work", () => {
  assert.deepEqual(searchQuestions(pool, "percent", { section: "rw" }).map((h) => h.q.id), ["r1"]);
  assert.deepEqual(searchQuestions(pool, "paris").map((h) => h.q.id), ["t1"]);
  assert.deepEqual(searchQuestions(pool, '"linear equations"').map((h) => h.q.id), ["m2"]);
});

test("math markup is ignored and answers are never searched", () => {
  assert.deepEqual(searchQuestions(pool, "3x").map((h) => h.q.id), ["m2"]);
  assert.deepEqual(searchQuestions(pool, "secret"), []);
});

test("limit applies and ties sort by id", () => {
  assert.equal(searchQuestions(pool, "percent", { limit: 2 }).length, 2);
  assert.deepEqual(searchQuestions(pool, "algebra").map((h) => h.q.id), ["m1", "m2"]);
});

test("snippet is plain text and shortened", () => {
  assert.equal(snippet(pool[2]), "the percent sign is old. ____ which transition fits?");
  assert.ok(snippet({ ...pool[0], stem: "word ".repeat(100) }).endsWith("..."));
  assert.ok(!snippet(pool[1]).includes("\\("));
});
