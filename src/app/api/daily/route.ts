import { getUser } from "@/lib/auth";
import { bad, json, rateLimit } from "@/lib/http";
import { castVote } from "@/lib/daily";

/** Records the viewer's vote on today's daily question and returns the poll results. Never reveals the answer. */
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return bad("Not logged in", 401);
  if (!rateLimit(`daily-answer:${user.id}`, 60, 60_000)) return bad("Slow down a little.", 429);
  const b = (await req.json().catch(() => null)) as { section?: unknown; choice?: unknown; day?: unknown } | null;
  if (b?.section !== "math" && b?.section !== "rw") return bad("Bad section");
  if (typeof b.choice !== "string" || !["A", "B", "C", "D"].includes(b.choice)) return bad("Bad choice");
  if (typeof b.day !== "number" || !Number.isInteger(b.day)) return bad("Missing question day");
  const poll = castVote(b.section, user.id, b.choice, b.day);
  return poll ? json(poll) : bad("A new question is available.", 409);
}
