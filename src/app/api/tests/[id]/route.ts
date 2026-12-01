import { BY_ID, toPublic } from "@/lib/bank";
import { getUser } from "@/lib/auth";
import { bad, json } from "@/lib/http";
import { MODULES, getTest, saveState, submitModule } from "@/lib/tests";

async function load(params: Promise<{ id: string }>) {
  const user = await getUser();
  if (!user) return { error: bad("Not logged in", 401) };
  const id = Number((await params).id);
  return { user, id };
}

function view(t: NonNullable<ReturnType<typeof getTest>>) {
  const s = t.state;
  const mod = s.modules[s.current];
  const cfg = MODULES[s.current];
  const remainingMs = mod.startedAt ? Math.max(0, mod.startedAt + cfg.minutes * 60_000 - Date.now()) : cfg.minutes * 60_000;
  return {
    finished: !!t.finished_at,
    current: s.current,
    section: cfg.section,
    minutes: cfg.minutes,
    started: !!mod.startedAt,
    remainingMs,
    questions: mod.ids.filter((qid) => BY_ID.has(qid)).map((qid) => toPublic(BY_ID.get(qid)!)),
    answers: Object.fromEntries(mod.ids.filter((q) => s.answers[q] !== undefined).map((q) => [q, s.answers[q]])),
    flags: s.flags.filter((f) => mod.ids.includes(f)),
  };
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = await load(params);
  if ("error" in r) return r.error;
  const t = getTest(r.user.id, r.id);
  return t ? json(view(t)) : bad("Test not found", 404);
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = await load(params);
  if ("error" in r) return r.error;
  const body = await req.json().catch(() => ({}));
  if (!body || typeof body !== "object") return bad("Unknown action");
  const t = getTest(r.user.id, r.id);
  if (!t) return bad("Test not found", 404);
  const s = t.state;
  if (body.module !== undefined) {
    if (!Number.isInteger(body.module) || body.module < 0 || body.module >= MODULES.length) return bad("Invalid module");
    if (body.action === "submit" && (body.module < s.current || t.finished_at)) return json(view(t));
    if (body.module !== s.current) return bad("This module has changed. Reload the test.", 409);
  }
  if (t.finished_at) return bad("Test already finished", 409);
  const mod = s.modules[s.current];
  if (body.action === "start") {
    if (!mod.startedAt) mod.startedAt = Date.now();
    saveState(r.id, s);
  } else if (body.action === "answer") {
    const qid = String(body.qid ?? "");
    if (!mod.ids.includes(qid)) return bad("Question not in current module");
    const v = String(body.value ?? "").slice(0, 20);
    if (v) s.answers[qid] = v;
    else delete s.answers[qid];
    saveState(r.id, s);
  } else if (body.action === "flag") {
    const qid = String(body.qid ?? "");
    if (!mod.ids.includes(qid)) return bad("Question not in current module");
    const wasFlagged = s.flags.includes(qid);
    const flagged = typeof body.flagged === "boolean" ? body.flagged : !wasFlagged;
    if (flagged && !wasFlagged) s.flags.push(qid);
    if (!flagged && wasFlagged) s.flags = s.flags.filter((f) => f !== qid);
    saveState(r.id, s);
  } else if (body.action === "submit") {
    submitModule(r.user.id, r.id);
  } else return bad("Unknown action");
  return json(view(getTest(r.user.id, r.id)!));
}
