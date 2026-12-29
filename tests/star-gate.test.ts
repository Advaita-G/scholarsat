import { test } from "node:test";
import assert from "node:assert/strict";
import { studyDestination } from "../src/lib/star-gate";
import { topics } from "../src/lib/site-assistant";

test("returns students to their study link without forwarding internal navigation data", () => {
  assert.equal(studyDestination("/practice/play?ids=abc%2Cdef&_rsc=123"), "/practice/play?ids=abc%2Cdef");
  assert.equal(studyDestination("/class/ABC/results?key=local"), "/class/ABC/results?key=local");
  for (const url of ["https://example.org", "//example.org", "/\\example.org", "/practice/../api/auth/logout", "/onboarding/star", "/api/q/1"]) {
    assert.equal(studyDestination(url), "/dashboard");
  }
});

test("the site assistant explains the account requirement only on gated instances", () => {
  const facts = { questions: 100, skills: 10, testQuestions: 98, testLength: "2 h 14 min" };
  const answer = (requireStar: boolean) => topics({ ...facts, requireStar }).find(t => t.id === "account")!.answer;
  assert.match(answer(true), /GitHub/);
  assert.match(answer(false), /without signing in/);
});
