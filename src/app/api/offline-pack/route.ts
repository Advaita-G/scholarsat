import { BY_ID, QUESTIONS } from "@/lib/bank";
import { getUser } from "@/lib/auth";
import { bad, practiceRateLimited } from "@/lib/http";
import { practiceOrder } from "@/lib/practice-order";

/** A small set of questions with answers and explanations, so practice keeps working with no connection. */
export async function GET(req: Request) {
  const user = await getUser();
  const limited = practiceRateLimited(req, user?.id);
  if (limited) return limited;
  const sp = new URL(req.url).searchParams;
  const section = sp.get("section");
  if (section !== "rw" && section !== "math") return bad("Choose a section");
  const n = Math.min(60, Math.max(10, Math.floor(Number(sp.get("n")) || 40)));
  const pool = QUESTIONS.filter((q) => q.section === section);
  const questions = practiceOrder(pool, Math.random, n).map((id) => BY_ID.get(id)!).filter(Boolean);
  return Response.json({ section, savedAt: Date.now(), questions }, { headers: { "Cache-Control": "private, no-store" } });
}
