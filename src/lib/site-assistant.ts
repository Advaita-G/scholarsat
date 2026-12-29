import type { ChatMessage } from "./ai";

export type Facts = { requireStar?: boolean; questions: number; skills: number; testQuestions: number; testLength: string };
export type Topic = { id: string; title: string; keywords: string[]; answer: string; links?: { label: string; href: string }[] };

/** What the site assistant knows. Plain facts, so the free built-in answers and the optional AI agree. */
export function topics(f: Facts): Topic[] {
  const n = f.questions.toLocaleString();
  return [
    { id: "free", title: "Is it really free?", keywords: ["free", "cost", "price", "pay", "paid", "premium", "trial", "subscription", "money", "paywall", "card"],
      answer: "Yes. Every question, practice test and feature is free, with no trial, no premium plan and no card. ScholarSAT is open source and run by CodeStarters, a student-led nonprofit. The only thing that can cost money is the optional AI tutor, and only if you connect a paid AI account of your own.",
      links: [{ label: "Create a free account", href: "/signup" }] },
    { id: "start", title: "Where should I start?", keywords: ["start", "begin", "begin", "first", "where", "how", "use", "getting started", "new"],
      answer: f.requireStar ? "Create a free account, star ScholarSAT on GitHub, then verify your star to start practicing." : `Try a few questions in Practice right now, no account needed. Then make a free account and take a baseline mock test. Your dashboard will point you at the skills worth drilling first, and every miss is saved for review.`,
      links: [{ label: "Practice now", href: "/practice" }, { label: "Create a free account", href: "/signup" }] },
    { id: "account", title: "Do I need an account?", keywords: ["account", "sign", "signup", "login", "log", "register", "email", "need"],
      answer: f.requireStar ? "Yes. You need a free ScholarSAT account and a GitHub account to star the project before practicing." : "No. You can practice from the question bank without signing in. A free account adds saved progress, mistake review, daily questions with streaks, a predicted score and full-length practice tests.",
      links: [{ label: f.requireStar ? "Practice" : "Practice without an account", href: "/practice" }] },
    { id: "questions", title: "What questions are in it?", keywords: ["questions", "bank", "official", "college", "board", "real", "original", "skills", "domains", "math", "reading", "writing", "rw", "topics", "content"],
      answer: `${n} questions across ${f.skills} skills, written for this project to follow the digital SAT's structure: the same domains, skills and question formats. They aren't official College Board questions. Every one has a worked explanation, and math answers are computed by the program so any equivalent form (0.5, .5, 1/2) is accepted.`,
      links: [{ label: "Open the question bank", href: "/practice" }, { label: "Search questions", href: "/practice/search" }] },
    { id: "tests", title: "Are there full practice tests?", keywords: ["test", "tests", "mock", "full", "length", "exam", "timed", "adaptive", "module", "bluebook", "minutes", "hours"],
      answer: `Yes. Each mock test has ${f.testQuestions} questions in ${f.testLength}, with two modules per section, and module 2 adapts to how you did on module 1. They need a free account. For the most realistic benchmark, also take College Board's free Bluebook tests.`,
      links: [{ label: "See practice tests", href: "/tests" }] },
    { id: "tutor", title: "How does the AI tutor work?", keywords: ["ai", "tutor", "hint", "explain", "explanation", "chatgpt", "gpt", "gemini", "claude", "groq", "api", "key", "openai", "anthropic", "assistant", "bot"],
      answer: "The tutor reads the exact question on your screen, gives a hint when you're stuck and walks through the answer after you commit. It runs on your own connection, either a ChatGPT plan or an API key from Gemini, Groq, OpenAI or Anthropic, so ScholarSAT never charges you. Some providers have free tiers. Your key stays in your browser. Worked explanations are always there without AI.",
      links: [{ label: "Try the tutor", href: "/tutor" }] },
    { id: "score", title: "How is the predicted score worked out?", keywords: ["score", "predicted", "prediction", "estimate", "accurate", "accuracy", "1600", "points", "goal", "target"],
      answer: "It's an estimate from your accuracy across ScholarSAT questions and mock tests, weighted by difficulty, with a breakdown by section and domain. Use it to watch your direction, and use official Bluebook tests when you want the most realistic number.",
      links: [{ label: "Score calculator", href: "/diagnostics" }] },
    { id: "review", title: "What happens to questions I miss?", keywords: ["miss", "missed", "mistake", "mistakes", "wrong", "review", "retry", "spaced", "repetition", "forget", "again"],
      answer: "Every miss is saved automatically. Review brings missed questions back on a spaced schedule (after about a day, three days, then a week) until you get them right, and you can note why you missed each one.",
      links: [{ label: "Mistake review", href: "/review" }] },
    { id: "vocab", title: "Is there vocabulary practice?", keywords: ["vocab", "vocabulary", "words", "flashcard", "flashcards", "word", "definition", "definitions"],
      answer: "Yes. Vocabulary flashcards cover high-value SAT words with clear definitions and example sentences, and they track what you've mastered.",
      links: [{ label: "Vocabulary", href: "/vocab" }] },
    { id: "daily", title: "What are daily questions?", keywords: ["daily", "streak", "streaks", "today", "every", "habit", "goal", "plan"],
      answer: "Two fresh questions every day, one math and one reading and writing, to keep your skills sharp and your streak alive. Onboarding also sets a daily goal from your test date and study time.",
      links: [{ label: "Dashboard", href: "/dashboard" }] },
    { id: "privacy", title: "What about my data?", keywords: ["privacy", "data", "private", "safe", "secure", "security", "track", "tracking", "store", "stored", "delete"],
      answer: "Your progress is stored on the ScholarSAT server under your account. An AI key you connect stays in your own browser and is only sent to the provider you chose. The full details are in the privacy policy.",
      links: [{ label: "Privacy", href: "/privacy" }] },
    { id: "who", title: "Who makes ScholarSAT?", keywords: ["who", "made", "makes", "codestarters", "nonprofit", "open", "source", "github", "contribute", "team", "built"],
      answer: "CodeStarters, a student-led nonprofit that makes computer science and AI accessible to every young student. The project is open source on GitHub and contributions are welcome.",
      links: [{ label: "codestarters.org", href: "https://codestarters.org" }] },
  ];
}

export const SUGGESTIONS = ["Where should I start?", "Is it really free?", "How does the AI tutor work?", "Are there full practice tests?"];

const STOP = new Set(["the", "a", "an", "is", "are", "do", "does", "i", "my", "me", "you", "it", "to", "of", "and", "or", "in", "on", "for", "can", "what", "how", "there", "this", "that", "with", "about", "scholarsat", "sat"]);
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w && !STOP.has(w));

/** The best matching topic for a message, or null when nothing fits well enough. */
export function matchTopic(text: string, list: Topic[]): Topic | null {
  const w = new Set(words(text));
  if (!w.size) return null;
  let best: Topic | null = null, bestScore = 0;
  for (const t of list) {
    let score = 0;
    for (const k of t.keywords) {
      if (k.includes(" ") ? text.toLowerCase().includes(k) : w.has(k)) score += 2;
    }
    for (const x of words(t.title)) if (w.has(x)) score += 1;
    if (score > bestScore) { best = t; bestScore = score; }
  }
  return bestScore >= 2 ? best : null;
}

export const FALLBACK = "I'm not sure about that one. I can answer questions about what ScholarSAT includes, how the tests, review and tutor work, and what it costs. To get open-ended answers, connect your own AI account below.";

export function assistantSystemPrompt(list: Topic[]): string {
  const facts = list.map((t) => `- ${t.title} ${t.answer}`).join("\n");
  return [
    "You are the assistant on the ScholarSAT website, a free, open-source SAT practice site made by CodeStarters.",
    "Answer questions about ScholarSAT and about studying for the digital SAT. Keep replies to a few short sentences, in plain language, with no markdown headings.",
    "Only state features that appear in the facts below. If you don't know, say so and suggest the Practice page. Do not invent prices, features, scores or dates.",
    "Do not solve specific practice questions for the student; encourage them to try it and use the AI tutor inside the practice screen.",
    "Facts:",
    facts,
    "Pages: /practice, /practice/search, /tests, /review, /vocab, /tutor, /diagnostics, /signup, /login, /privacy, /terms.",
  ].join("\n");
}

/** Only the most recent turns go to the provider, to keep requests small. */
export function recentTurns(messages: ChatMessage[], max = 8): ChatMessage[] {
  return messages.slice(-max);
}
