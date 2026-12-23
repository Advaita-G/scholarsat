import { BY_ID } from "@/lib/bank";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { addFeedback, parseFeedback } from "@/lib/feedback";
import { bad, clientIp, json, rateLimit } from "@/lib/http";

/** Anyone can report a problem with a question, signed in or not. Limits keep it from being used for spam. */
export async function POST(req: Request) {
  const user = await getUser();
  const key = user ? "feedback:user:" + user.id : "feedback:ip:" + clientIp(req);
  if (!rateLimit(key, user ? 20 : 6, 3_600_000)) return bad("You have sent a lot of reports. Try again later.", 429);
  const body = await req.json().catch(() => null);
  const f = parseFeedback(body, (id) => BY_ID.has(id));
  if (typeof f === "string") return bad(f);
  const r = addFeedback(db, f, user?.id ?? null);
  return json({ ok: true, duplicate: r === "duplicate" });
}
