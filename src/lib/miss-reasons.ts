/** Why a student missed a question. Safe to import from client components (no database here). */
export const MISS_REASONS = [
  { id: "misread", label: "Misread it" },
  { id: "careless", label: "Careless slip" },
  { id: "rushed", label: "Rushed" },
  { id: "dont_know", label: "Didn't know it" },
] as const;

export type MissReasonId = (typeof MISS_REASONS)[number]["id"];

export const isMissReason = (v: unknown): v is MissReasonId => MISS_REASONS.some((r) => r.id === v);

/** One short, practical tip for the reason a student misses the most. Returns null with too little data to say. */
export function patternAdvice(counts: Record<MissReasonId, number>, minTagged = 4): { reason: MissReasonId; share: number; tip: string } | null {
  const tagged = Object.values(counts).reduce((a, b) => a + b, 0);
  if (tagged < minTagged) return null;
  const [reason, n] = (Object.entries(counts) as [MissReasonId, number][]).sort((a, b) => b[1] - a[1])[0];
  const tips: Record<MissReasonId, string> = {
    misread: "Before you pick an answer, say in your own words what the question is asking for. Circle words like NOT, EXCEPT and the unit.",
    careless: "Check your last step. For math, plug your answer back in. For reading, re-read the sentence your answer points to.",
    rushed: "Try Timed mode on short sets so a normal pace feels normal. Skip and come back instead of guessing fast.",
    dont_know: "This is a content gap. Drill the skills you miss most, then read each explanation before moving on.",
  };
  return { reason, share: n / tagged, tip: tips[reason] };
}
