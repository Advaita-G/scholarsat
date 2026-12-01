/**
 * Splits a bank explanation into sentences so a worked solution can read as numbered steps.
 * Math inside \( \) or \[ \] is never split. Returns one item when the text is a single sentence.
 */
/** A period after one capital letter ("Choice A.", "U.S.") or a common short form ends a word, not a sentence. */
const ABBREVIATION = /(?:^|[\s(])(?:[A-Z]|(?:[A-Za-z]\.)+[A-Za-z]|e\.g|i\.e|vs|Mr|Mrs|Ms|Dr|St|approx|Fig|No)\.$/;

export function explanationSteps(text: string): string[] {
  const steps: string[] = [];
  let current = "";
  let i = 0;
  while (i < text.length) {
    const open = text.startsWith("\\(", i) ? "\\)" : text.startsWith("\\[", i) ? "\\]" : null;
    if (open) {
      const end = text.indexOf(open, i + 2);
      const stop = end === -1 ? text.length : end + 2;
      current += text.slice(i, stop);
      i = stop;
      continue;
    }
    const ch = text[i];
    current += ch;
    i++;
    if (".!?".includes(ch)) {
      const rest = text.slice(i);
      const gap = rest.match(/^\s+/);
      if (gap && /^\s+(?:[A-Z"“]|\\[([])/.test(rest) && !(ch === "." && ABBREVIATION.test(current))) {
        steps.push(current.trim());
        current = "";
        i += gap[0].length;
      }
    }
  }
  if (current.trim()) steps.push(current.trim());
  return steps;
}
