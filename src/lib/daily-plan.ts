/** Builds today's short study plan from what a student already has waiting. Pure: safe on server and client. */
import { questionsPerDay } from "./onboarding";

export type PlanStep = { id: "review" | "drill" | "daily"; title: string; detail: string; minutes: number; href: string };
export type DailyPlan = { steps: PlanStep[]; minutes: number; questionsToday: number; allDone: boolean };

const MIN_PER_QUESTION = 2.5;

export function buildDailyPlan(input: {
  /** minutes per day the student chose, or null for the default */
  studyMinutes: number | null;
  /** missed questions due for review, most overdue first */
  dueIds: readonly string[];
  /** href for a weak-skill drill and how many questions it holds, if one exists */
  drill: { href: (count: number) => string; available: number; skills: string[] } | null;
  /** where today's unanswered daily question lives, or null once both are answered */
  dailyHref: string | null;
  answeredToday: number;
}): DailyPlan {
  const minutes = input.studyMinutes ?? 30;
  const goal = questionsPerDay(minutes);
  let left = goal;
  const steps: PlanStep[] = [];

  const reviewN = Math.min(input.dueIds.length, Math.max(3, Math.round(goal * 0.4)), left);
  if (reviewN > 0) {
    steps.push({
      id: "review",
      title: `Review ${reviewN} missed question${reviewN === 1 ? "" : "s"}`,
      detail: "They are due today, and getting them right moves them up the ladder.",
      minutes: Math.round(reviewN * MIN_PER_QUESTION),
      href: `/practice/play?ids=${input.dueIds.slice(0, reviewN).join(",")}&title=${encodeURIComponent("Due today")}`,
    });
    left -= reviewN;
  }

  const daily = left >= 1 && input.dailyHref !== null;
  const reserve = daily ? 1 : 0;
  const drillN = input.drill ? Math.min(input.drill.available, Math.max(0, left - reserve)) : 0;
  if (drillN >= 3) {
    steps.push({
      id: "drill",
      title: `Drill ${input.drill!.skills.length > 1 ? "your weakest skills" : input.drill!.skills[0]}`,
      detail: `${drillN} questions${input.drill!.skills.length > 1 ? ` across ${input.drill!.skills.length} skills` : ""}, timed so you can feel the pace.`,
      minutes: Math.round(drillN * MIN_PER_QUESTION),
      href: input.drill!.href(drillN),
    });
    left -= drillN;
  }

  if (daily) {
    steps.push({ id: "daily", title: "Today's daily question", detail: "One question, same as everyone else today.", minutes: 3, href: input.dailyHref! });
  }

  return {
    steps,
    minutes: steps.reduce((t, s) => t + s.minutes, 0),
    questionsToday: goal,
    allDone: input.answeredToday >= goal && steps.length === 0 && input.dailyHref === null,
  };
}
