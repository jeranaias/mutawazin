/** What the learner knows about each character. */

export interface CharRecord {
  hits: number;
  slips: number;
  /** Moving average of the time a hit takes. 0 until one has been timed. */
  ms: number;
  /** Moving average of right presses, 0 to 1. */
  acc: number;
}

export type Memory = Record<string, CharRecord>;

/** Weight of the newest press in the averages: they remember about the last ten. */
const NEWEST = 0.1;
/** Hits before a record is believed in full. */
const PROVEN = 7;
/** Milliseconds a key: about 40 words a minute, and what to assume of a key never timed. */
const FAST = 300;
const SLOW = 5000;

export function note(m: Memory, char: string, ok: boolean, latency: number | null): void {
  const r = (m[char] ??= { hits: 0, slips: 0, ms: 0, acc: 0 });
  if (ok) r.hits++;
  else r.slips++;
  // A plain average until there are ten presses, so the first one doesn't weigh on the rest.
  r.acc += (Number(ok) - r.acc) * Math.max(NEWEST, 1 / (r.hits + r.slips));
  if (ok && latency !== null) r.ms += (latency - r.ms) * (r.ms ? Math.max(NEWEST, 1 / r.hits) : 1);
}

/**
 * 0 unseen … 1 fast and reliable. From 0.5 the learner can probably find the key without help:
 * that takes five or six clean hits at a fair pace, and two slips undo it.
 */
export function strength(r: CharRecord | undefined): number {
  if (!r) return 0;
  const speed = Math.min(1, FAST / (r.ms || SLOW));
  return Math.min(1, r.hits / PROVEN) * r.acc ** 4 * Math.cbrt(speed);
}

/** Those of these characters that most need work, weakest first: pressed often enough to judge, and not yet second nature. */
export function weakest(m: Memory, among: string[], count: number): string[] {
  const judged = among.filter((c) => m[c] && m[c].hits + m[c].slips >= 5 && strength(m[c]) < 0.8);
  return judged.sort((a, b) => strength(m[a]) - strength(m[b])).slice(0, count);
}
