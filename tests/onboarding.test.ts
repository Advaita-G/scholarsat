import { test } from "node:test";
import assert from "node:assert/strict";
import { sanitizeAnswers } from "../src/lib/onboarding";

test("test dates must be real calendar days", () => {
  for (const testDate of ["2027-02-29", "2027-04-31", "2027-13-01", "not a date"]) {
    assert.equal(sanitizeAnswers({ testDate }).testDate, null);
  }
  assert.equal(sanitizeAnswers({ testDate: "2028-02-29" }).testDate, "2028-02-29");
});
