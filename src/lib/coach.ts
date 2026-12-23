/** Picks the one thing a student should do right now. Pure: safe on server and client. */
import type { DailyPlan } from "./daily-plan";

export type CoachMove = {
  kind: "resume-test" | "warm-up" | "mock-test" | "plan" | "bonus";
  label: string;
  why: string;
  href: string;
  /** how many more plan steps are waiting after this one */
  after: number;
};

export type CoachInput = {
  plan: DailyPlan;
  /** whole days until the test date, or null if none is set */
  daysToTest: number | null;
  /** whole days since the last finished mock test, or null if there has never been one */
  daysSinceTest: number | null;
  openTestId: number | null;
  answeredTotal: number;
};

/** Inside this window a student needs a full mock test about once a week to practice pacing. */
export const MOCK_WINDOW_DAYS = 21;
export const MOCK_EVERY_DAYS = 7;

export function coachMove(i: CoachInput): CoachMove {
  if (i.openTestId !== null) {
    return { kind: "resume-test", label: "Resume your practice test", why: "Your answers and timer are saved. Finish it while it is fresh.", href: `/tests/${i.openTestId}`, after: i.plan.steps.length };
  }
  if (i.answeredTotal === 0) {
    return { kind: "warm-up", label: "Start with a 10-question warm-up", why: "A short set so we can learn what to work on first.", href: `/practice/play?section=rw&limit=10&title=${encodeURIComponent("Warm-up")}`, after: 0 };
  }
  const near = i.daysToTest !== null && i.daysToTest >= 0 && i.daysToTest <= MOCK_WINDOW_DAYS;
  if (near && (i.daysSinceTest === null || i.daysSinceTest >= MOCK_EVERY_DAYS)) {
    const days = i.daysToTest!;
    return {
      kind: "mock-test",
      label: "Take a full practice test",
      why: `${days === 0 ? "Your test is today" : `${days} day${days === 1 ? "" : "s"} to go`}. ${i.daysSinceTest === null ? "You have not taken one yet." : `Your last one was ${i.daysSinceTest} days ago.`} A full run shows your pacing.`,
      href: "/tests",
      after: i.plan.steps.length,
    };
  }
  const [first, ...rest] = i.plan.steps;
  if (first) return { kind: "plan", label: first.title, why: first.detail, href: first.href, after: rest.length };
  return {
    kind: "bonus",
    label: i.plan.allDone ? "Today's goal is done. Add a bonus set" : "Pick a skill to practice",
    why: i.plan.allDone ? "Extra practice still counts toward your streak and your score." : "Nothing is waiting, so choose what you want to improve.",
    href: "/practice",
    after: 0,
  };
}
