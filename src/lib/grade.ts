/** SAT-style grading with no server-only imports, so the offline practice page can grade on the device. */

export function parseNum(s: string): number | null {
  const t = s.trim().replace(/\s+/g, "").replace(/^\+/, "");
  if (!t) return null;
  if (/^-?\d*\.?\d+\/-?\d*\.?\d+$/.test(t)) {
    const [p, q] = t.split("/").map(Number);
    return q === 0 ? null : p / q;
  }
  if (/^-?\d*\.?\d+$/.test(t)) return Number(t);
  return null;
}

/** Type-in answers accept any equivalent fraction or decimal (decimals may be rounded or truncated to fill the grid). */
export function gradeResponse(q: { type: "mcq" | "spr"; answer: string }, response: string): boolean {
  if (q.type === "mcq") return response.trim().toUpperCase() === q.answer;
  const want = parseNum(q.answer);
  const got = parseNum(response);
  if (want === null || got === null) return false;
  if (Math.abs(want - got) < 1e-9) return true;
  const dec = response.trim().split(".")[1];
  if (dec && dec.length >= 3) {
    const scale = 10 ** dec.length;
    return Math.abs(Math.trunc(want * scale) - got * scale) < 1e-6 || Math.abs(Math.round(want * scale) - got * scale) < 1e-6;
  }
  return false;
}
