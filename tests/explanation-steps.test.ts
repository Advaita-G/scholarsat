import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { explanationSteps } from "../src/lib/explanation-steps";
import type { Question } from "../src/lib/types";

test("splits worked solutions into steps without breaking math", () => {
  assert.deepEqual(explanationSteps("Subtract \\(1\\): \\(\\frac{x}{5} = 5\\). Multiply by \\(5\\): \\(x = 25\\)."),
    ["Subtract \\(1\\): \\(\\frac{x}{5} = 5\\).", "Multiply by \\(5\\): \\(x = 25\\)."]);
  assert.deepEqual(explanationSteps("The value is \\(3.5. \\) Done here."), ["The value is \\(3.5. \\) Done here."]);
  assert.deepEqual(explanationSteps("Use 2.5 as the rate. Then \\(y = 5\\)."), ["Use 2.5 as the rate.", "Then \\(y = 5\\)."]);
  assert.deepEqual(explanationSteps("One sentence"), ["One sentence"]);
  assert.deepEqual(explanationSteps("Use the U.S. Census value. Then add 4."), ["Use the U.S. Census value.", "Then add 4."]);
  assert.deepEqual(explanationSteps("Eliminate Choice A. B is too large. Solve for x. Then check."),
    ["Eliminate Choice A. B is too large.", "Solve for x.", "Then check."]);
});

test("every bank explanation keeps its full text and balanced math", () => {
  const bank: Question[] = JSON.parse(readFileSync("src/data/questions.json", "utf8"));
  for (const q of bank) {
    const steps = explanationSteps(q.explanation);
    assert.equal(steps.join(" ").replace(/\s+/g, " "), q.explanation.trim().replace(/\s+/g, " "), q.id);
    for (const s of steps) assert.equal((s.match(/\\\(/g) ?? []).length, (s.match(/\\\)/g) ?? []).length, q.id);
  }
});
