import { getUser } from "@/lib/auth";
import { bad, json, rateLimit } from "@/lib/http";
import { createSquad, joinSquad, leaveSquad } from "@/lib/squads";
import { cleanSquadName, isSquadCode } from "@/lib/squads-core";

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return bad("Log in to use squads", 401);
  if (!rateLimit("squads:" + user.id, 30, 600_000)) return bad("Slow down for a moment.", 429);
  const body = await req.json().catch(() => null);
  const action = body?.action;
  if (action === "create") {
    const r = createSquad(user.id, cleanSquadName(body.name));
    return r.ok ? json({ code: r.code }) : bad(r.error);
  }
  const code = String(body?.code ?? "").trim().toUpperCase();
  if (!isSquadCode(code)) return bad("That code does not look right. Squad codes have 6 letters and numbers.");
  if (action === "join") {
    const r = joinSquad(user.id, code);
    return r.ok ? json({ code: r.code }) : bad(r.error);
  }
  if (action === "leave") {
    leaveSquad(user.id, code);
    return json({ ok: true });
  }
  return bad("Unknown action");
}
