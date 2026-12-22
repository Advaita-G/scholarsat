import "server-only";
import { db } from "./db";

/** Answers per UTC day for the last `days` days, as a map from day number to count. */
export function activityCounts(userId: number, days = 90, now = Date.now()) {
  const since = (Math.floor(now / 86_400_000) - days) * 86_400_000;
  const rows = db
    .prepare("SELECT CAST(created_at / 86400000 AS INTEGER) AS d, COUNT(*) AS n FROM attempts WHERE user_id = ? AND created_at >= ? GROUP BY d")
    .all(userId, since) as { d: number; n: number }[];
  return new Map(rows.map((r) => [r.d, r.n]));
}

/** Total of each finished mock test, oldest first. */
export function testTotals(userId: number) {
  const rows = db
    .prepare("SELECT score_rw, score_math FROM tests WHERE user_id = ? AND finished_at IS NOT NULL AND score_rw IS NOT NULL AND score_math IS NOT NULL ORDER BY finished_at")
    .all(userId) as { score_rw: number; score_math: number }[];
  return rows.map((r) => r.score_rw + r.score_math);
}
