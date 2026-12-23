import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "./db";
import { codeFrom } from "./classroom-core";
import { MAX_SQUADS_PER_USER, SQUAD_MAX_MEMBERS, memberView, squadStreak, type SquadMemberView } from "./squads-core";

let ready = false;
function ensure() {
  if (ready) return;
  db.exec(`
    CREATE TABLE IF NOT EXISTS squads (
      code TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS squad_members (
      code TEXT NOT NULL REFERENCES squads(code) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      joined_at INTEGER NOT NULL,
      PRIMARY KEY (code, user_id)
    );
    CREATE INDEX IF NOT EXISTS squad_members_user ON squad_members(user_id);
  `);
  ready = true;
}

export type SquadResult = { ok: true; code: string } | { ok: false; error: string };

const countFor = (userId: number) => (db.prepare("SELECT COUNT(*) n FROM squad_members WHERE user_id = ?").get(userId) as { n: number }).n;

export function createSquad(userId: number, name: string): SquadResult {
  ensure();
  if (!name) return { ok: false, error: "Give your squad a name." };
  if (countFor(userId) >= MAX_SQUADS_PER_USER) return { ok: false, error: "You are in the maximum number of squads." };
  for (let tries = 0; tries < 8; tries++) {
    const code = codeFrom(randomBytes(6));
    try {
      db.prepare("INSERT INTO squads (code, name, created_by, created_at) VALUES (?, ?, ?, ?)").run(code, name, userId, Date.now());
      db.prepare("INSERT INTO squad_members (code, user_id, joined_at) VALUES (?, ?, ?)").run(code, userId, Date.now());
      return { ok: true, code };
    } catch (e) {
      if (!String(e).includes("UNIQUE")) throw e;
    }
  }
  return { ok: false, error: "Could not make a squad code. Try again." };
}

export function joinSquad(userId: number, code: string): SquadResult {
  ensure();
  if (!db.prepare("SELECT 1 FROM squads WHERE code = ?").get(code)) return { ok: false, error: "No squad has that code." };
  if (db.prepare("SELECT 1 FROM squad_members WHERE code = ? AND user_id = ?").get(code, userId)) return { ok: true, code };
  const n = (db.prepare("SELECT COUNT(*) n FROM squad_members WHERE code = ?").get(code) as { n: number }).n;
  if (n >= SQUAD_MAX_MEMBERS) return { ok: false, error: `That squad is full (${SQUAD_MAX_MEMBERS} people).` };
  if (countFor(userId) >= MAX_SQUADS_PER_USER) return { ok: false, error: "You are in the maximum number of squads." };
  db.prepare("INSERT INTO squad_members (code, user_id, joined_at) VALUES (?, ?, ?)").run(code, userId, Date.now());
  return { ok: true, code };
}

export function leaveSquad(userId: number, code: string) {
  ensure();
  db.prepare("DELETE FROM squad_members WHERE code = ? AND user_id = ?").run(code, userId);
  // An empty squad is removed, so codes do not pile up.
  if (!db.prepare("SELECT 1 FROM squad_members WHERE code = ?").get(code)) db.prepare("DELETE FROM squads WHERE code = ?").run(code);
}

export function mySquads(userId: number) {
  ensure();
  return db
    .prepare("SELECT s.code, s.name, (SELECT COUNT(*) FROM squad_members m2 WHERE m2.code = s.code) AS members FROM squads s JOIN squad_members m ON m.code = s.code WHERE m.user_id = ? ORDER BY m.joined_at DESC")
    .all(userId) as { code: string; name: string; members: number }[];
}

export function squadInfo(code: string) {
  ensure();
  const s = db.prepare("SELECT code, name FROM squads WHERE code = ?").get(code) as { code: string; name: string } | undefined;
  if (!s) return null;
  const members = (db.prepare("SELECT COUNT(*) n FROM squad_members WHERE code = ?").get(code) as { n: number }).n;
  return { ...s, members };
}

/** Members, their streaks and today's activity. Only for someone who is in the squad. */
export function squadView(code: string, viewerId: number, now = Date.now()) {
  ensure();
  const info = squadInfo(code);
  if (!info) return null;
  const people = db.prepare("SELECT u.id AS userId, u.name AS name FROM squad_members m JOIN users u ON u.id = m.user_id WHERE m.code = ? ORDER BY m.joined_at").all(code) as { userId: number; name: string }[];
  if (!people.some((p) => p.userId === viewerId)) return { ...info, member: false as const };
  const today = Math.floor(now / 86_400_000);
  const since = (today - 120) * 86_400_000;
  const perUser = new Map<number, Map<number, number>>(people.map((p) => [p.userId, new Map()]));
  const ids = people.map((p) => p.userId);
  const rows = db
    .prepare(`SELECT user_id, CAST(created_at / 86400000 AS INTEGER) AS d, COUNT(*) AS n FROM attempts WHERE user_id IN (${ids.map(() => "?").join(",")}) AND created_at >= ? GROUP BY user_id, d`)
    .all(...ids, since) as { user_id: number; d: number; n: number }[];
  for (const r of rows) perUser.get(r.user_id)?.set(r.d, r.n);
  const members: SquadMemberView[] = people.map((p) => memberView(p, viewerId, perUser.get(p.userId)!, today));
  const streak = squadStreak(people.map((p) => new Set([...perUser.get(p.userId)!].filter(([, n]) => n > 0).map(([d]) => d))), today);
  return { ...info, member: true as const, members: members.length, people: members, streak, studiedToday: members.filter((m) => m.today > 0).length };
}
