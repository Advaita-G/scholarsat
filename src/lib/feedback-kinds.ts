/** Report types and limits. Kept free of database code so the client bundle can import it. */
export const FEEDBACK_KINDS = [
  { id: "wrong-answer", label: "The marked answer looks wrong" },
  { id: "unclear", label: "The question is unclear" },
  { id: "explanation", label: "The explanation is wrong or confusing" },
  { id: "suggest", label: "I have a better explanation" },
] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number]["id"];
export const MAX_NOTE = 600;
