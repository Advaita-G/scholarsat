import { BY_ID, toPublic } from "@/lib/bank";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { bad, practiceRateLimited } from "@/lib/http";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  const limited = practiceRateLimited(req, user?.id);
  if (limited) return limited;
  const { id } = await params;
  const q = BY_ID.get(id);
  if (!q) return bad("Not found", 404);
  let bookmarked = false;
  let last: { response: string; correct: number } | undefined;
  if (user) {
    bookmarked = !!db.prepare("SELECT 1 FROM bookmarks WHERE user_id = ? AND question_id = ?").get(user.id, id);
    last = db.prepare("SELECT response, correct FROM attempts WHERE user_id = ? AND question_id = ? ORDER BY id DESC LIMIT 1").get(user.id, id) as typeof last;
  }
  return Response.json({ question: toPublic(q), bookmarked, last: last ?? null }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
