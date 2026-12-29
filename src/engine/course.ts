/** What to type next: lessons, words, sentences, and the learner's own text. */
import { strokeFor } from "../layouts";
import type { Layout, Mode, Sentence, Topic, Word } from "../types";
import { isMark, strip } from "./line";
import { strength, type CharRecord, type Memory } from "./memory";

export interface Progress {
  /** 0-based into layout.steps. */
  step: number;
  memory: Memory;
}

export interface Bank {
  /** Most frequent first. */
  words: Word[];
  sentences: Sentence[];
}

export interface PromptWord {
  /** Vowelled, without the punctuation around it. */
  w: string;
  g: string | null;
  /** Where it is in the prompt's text. */
  at: number;
  len: number;
}

export interface Prompt {
  /** What to type. */
  text: string;
  /** The same with all its marks, whether or not they are shown. */
  marked: string;
  words: PromptWord[];
  translation: string | null;
}

/** A line of the learner's own text, with its meaning if the text gives one. */
export interface OwnLine {
  t: string;
  g: string | null;
}

export interface Ask {
  layout: Layout;
  mode: Mode | "weak";
  /** For "weak": the characters to work on. */
  weak?: string[];
  progress: Progress;
  harakat: boolean;
  topic: Topic;
  own: OwnLine[];
  ownAt: number;
  /** Words or whole lines shown lately, newest first. */
  recent: string[];
  random?: () => number;
}

/** A word that could go in a line. `lean` makes it more or less likely. */
interface Item {
  w: string;
  g: string | null;
  lean?: number;
}

/** Characters that fit on one row, not counting marks: at display size, and for pasted text. */
const ROW = 32;
const OWN_ROW = 42;
/**
 * A character is learned after this many hits, if no more than about three of its last ten presses
 * were slips. Asking for more traps careless learners: at 0.8 some would sit 40 lines on one step.
 */
const ENOUGH = 10;
const GOOD = 0.7;
/** With fewer hits than this a character is still new, and lines open with a drill. */
const FEW = 4;

const POINTS = "،.؟";
const WORD = /[\p{L}\p{M}\p{N}]+/gu;
const TANWIN = /[\u064B-\u064D]/;
/** Letters that can carry any vowel. */
const CARRIER = /[\u0628\u062A-\u063A\u0641-\u0647]/;

const size = (s: string) => strip(s).length;
const whole = (s: string) => s;

/** Every character introduced up to and including this step. */
export function known(layout: Layout, step: number): Set<string> {
  return new Set(layout.steps.slice(0, step + 1).flat());
}

export const isLearned = (r: CharRecord | undefined): boolean => !!r && r.hits >= ENOUGH && r.acc >= GOOD;

/** The current step is learned: time to unlock the next. */
export const ready = (layout: Layout, p: Progress): boolean => !!layout.steps[p.step]?.every((c) => isLearned(p.memory[c]));

/** Never empty: with nothing suitable in the bank it falls back to a lesson, and a lesson to single letters. */
export function nextPrompt(ask: Ask, bank: Bank): Prompt {
  const asked = ask.mode === "own" ? ownLine(ask) : ask.mode === "sentences" ? sentence(ask, bank) : null;
  const teach = ask.mode === "learn" || (ask.mode === "weak" && !!ask.weak?.length);
  return asked ?? (teach ? null : words(ask, bank)) ?? lesson(ask, bank);
}

function ownLine({ own, ownAt, harakat }: Ask): Prompt | null {
  const line = own[ownAt % own.length];
  return line ? fromSentence(line, harakat) : null;
}

function sentence({ topic, recent, harakat, random }: Ask, { sentences }: Bank): Prompt | null {
  const onTopic = sentences.filter((s) => s.topic === topic);
  const s = pick(unseen(onTopic, (s) => s.t, recent), () => 1, random);
  return s ? fromSentence(s, harakat) : null;
}

export const fromSentence = (s: { t: string; g: string | null }, harakat: boolean): Prompt => toPrompt(s.t, harakat ? whole : strip, [], s.g);

function words(ask: Ask, bank: Bank): Prompt | null {
  const show = ask.harakat ? whole : strip;
  // The commonest words at first. The reach grows with practice; after some 5,000 keys the whole bank is in play.
  const typed = Object.values(ask.progress.memory).reduce((sum, r) => sum + r.hits, 0);
  const reach = 100 + typed / 10;
  const pool = bank.words.map((word, i) => ({ ...word, lean: Math.exp(-i / reach) }));
  const line = fill(ask, pool, { min: 6, max: 8, room: ROW + 1 }, show);
  return line.length ? toPrompt(line.map((i) => i.w).join(" "), show, line) : null;
}

/** What a line is built around, the step's new characters or the learner's weakest, and what else may be in it. */
function scope({ layout, mode, weak = [], progress: { step, memory } }: Ask): { met: Set<string>; fresh: string[] } {
  const met = known(layout, step);
  if (mode !== "weak" || !weak.length) return { met, fresh: layout.steps[step] ?? [] };
  const tried = layout.steps.flat().filter((c) => (memory[c]?.hits ?? 0) >= FEW);
  // Marks come along only if one of them is what needs work.
  return { met: new Set([...met, ...tried, ...weak].filter((c) => !isMark(c) || weak.some(isMark))), fresh: weak };
}

/**
 * A line made only of characters met so far, built around a few of them. It opens
 * with a drill while one of them is new: "ب ك ب ك باب كلب".
 */
function lesson(ask: Ask, bank: Bank, drill = false): Prompt {
  const { recent, random, progress: { memory } } = ask;
  const { met, fresh } = scope(ask);
  const points = fresh.filter((c) => POINTS.includes(c));
  const inWords = fresh.filter((c) => !POINTS.includes(c));
  const show = [...met].some(isMark) ? whole : strip;

  // The words have no case endings, so tanwin has to come from the sentences.
  const tokens = new Set(fresh.some((c) => TANWIN.test(c)) ? bank.sentences.flatMap((s) => s.t.match(WORD) ?? []) : []);
  const endings = [...tokens].filter((w) => TANWIN.test(w) && !bank.words.some((i) => i.w === w)).map((w) => ({ w, g: null }));
  const pool: Item[] = [...bank.words, ...endings].filter((i) => [...show(i.w)].every((c) => met.has(c)));

  const hits = (c: string) => memory[c]?.hits ?? 0;
  drill ||= fresh.some((c) => hits(c) < FEW);
  const turn = inWords.indexOf(recent[0] ?? "") + 1; // so that two drills running don't start alike
  const order = [...inWords.slice(turn), ...inWords.slice(0, turn)];
  const singles = Array.from({ length: !drill ? 0 : inWords.length === 1 ? 4 : 2 }, () => {
    // "ب ك ب ك", or "بَ بِ بُ تَ تِ تُ", or in a step of points only "ب، ب. ب؟".
    const carrier = pick([...met].filter((c) => CARRIER.test(c)), () => 1, random) ?? "ل";
    if (!inWords.length) return points.map(() => carrier);
    return order.map((c) => (isMark(c) ? carrier + c + (c === "\u064B" ? "ا" : "") : c));
  }).flat();

  const point = points.length ? 1 : 0; // the room one takes after a word
  const min = drill ? 3 : Math.max(5, 2 * fresh.length);
  const max = drill ? 4 - point : 7 - point;
  const room = ROW + 1 - singles.reduce((sum, s) => sum + size(s) + 1 + point, 0) - max * point;
  const count = (line: Item[], c: string) => line.reduce((n, i) => n + i.w.split(c).length - 1, 0);
  const line = fill(ask, pool, { min, max, room }, show, (soFar) =>
    inWords
      .filter((c) => soFar.length < 4 || count(soFar, c) < 3)
      .sort((a, b) => count(soFar, a) - count(soFar, b) || hits(a) - hits(b)),
  );
  // Too few words to practice in, as in the first step, whose only word is لا.
  const thin = new Set(line).size < min || inWords.some((c) => count(line, c) < 2);
  if (thin && !drill) return lesson(ask, bank, true);
  return toPrompt(punctuate([...singles, ...line.map((i) => i.w)], points), show, line);
}

/** Puts points where they would go in a list: "كتاب، قلم. باب، بيت." */
function punctuate(tokens: string[], points: string[]): string {
  const cycle = points.length === 1 ? ["", ...points] : points;
  const stop = points.findLast((c) => c !== "،") ?? "";
  return tokens.map((w, i) => w + (i === tokens.length - 1 ? stop : (cycle[i % cycle.length] ?? ""))).join(" ");
}

/**
 * Picks words one at a time until the row is full, leaning toward weak letters and away from what
 * was shown lately. `wants` lists characters the next word should have, most wanted first.
 */
function fill(
  { progress, recent, random }: Ask,
  pool: Item[],
  { min, max, room }: { min: number; max: number; room: number },
  show: (s: string) => string,
  wants: (soFar: Item[]) => string[] = () => [],
): Item[] {
  const weak = (i: Item) => {
    const chars = [...show(i.w)];
    return chars.reduce((sum, c) => sum + 1 - strength(progress.memory[c]), 0) / chars.length;
  };
  const line: Item[] = [];
  // Past the minimum, stop rather than squeeze in one more two-letter word.
  while (line.length < max && (line.length < min || room > 5)) {
    const owed = 4 * Math.max(0, min - line.length - 1);
    // A word comes back only once every other has had a turn, which takes a tiny pool.
    const used = line.slice(Math.max(0, line.length + 1 - pool.length));
    const fits = pool.filter((i) => size(i.w) < room - owed && !used.includes(i));
    const wanted = wants(line).map((c) => fits.filter((i) => i.w.includes(c)));
    const from = unseen(wanted.find((list) => list.length) ?? fits, (i) => i.w, recent);
    // Cubed, so that a learner weak in two letters meets one or two of them in every line.
    const next = pick(from, (i) => (i.lean ?? 1) * (0.01 + weak(i)) ** 3, random);
    if (!next) break;
    line.push(next);
    room -= size(next.w) + 1;
  }
  return line;
}

/** Leaves out what was shown lately. If that leaves nothing, only what was shown last, and so on. */
function unseen<T>(items: T[], text: (item: T) => string, recent: string[]): T[] {
  const tokens = (s: string): string[] => strip(s).match(WORD) ?? [];
  const seen = new Set(recent.flatMap(tokens));
  const left = items.filter((i) => !tokens(text(i)).every((t) => seen.has(t)));
  return left.length || !recent.length ? left : unseen(items, text, recent.slice(0, recent.length >> 1));
}

/** A random item, in proportion to its weight. */
function pick<T>(items: T[], weight: (item: T) => number, random = Math.random): T | undefined {
  const weights = items.map(weight);
  let at = random() * weights.reduce((sum, w) => sum + w, 0);
  return items.find((_, i) => (at -= weights[i]!) < 0) ?? items.at(-1);
}

/** Turns vowelled text into a prompt: hides the marks if asked, and locates each word in what is left. */
function toPrompt(text: string, show: (s: string) => string, items: Item[] = [], translation: string | null = null): Prompt {
  const words = [...text.matchAll(WORD)].map(({ 0: w, index }) => ({
    w,
    g: items.find((i) => i.w === w)?.g ?? null,
    at: show(text.slice(0, index)).length,
    len: show(w).length,
  }));
  return { text: show(text), marked: text, words, translation };
}

/** The same prompt, with its marks shown or hidden. */
export function withMarks(p: Prompt, harakat: boolean): Prompt {
  return toPrompt(p.marked, harakat ? whole : strip, p.words, p.translation);
}

/** Characters that mean the same. One the layout can't type gives way to the first in its group that it can. */
const SAME = [
  "اٱ", "يی", "كکگ", "بپ", "فڤ", "جچ", "زژ", "\u0652\u06E1",
  "،,", "؛;", "؟?", "٪%", ".٫", "-–—", "'’‘", "\"“”«»",
  ...[..."٠١٢٣٤٥٦٧٨٩"].map((digit, i) => digit + i + "۰۱۲۳۴۵۶۷۸۹"[i]),
];

/**
 * The learner's pasted text as lines to type. A row with a bar in it, or columns pasted from a
 * spreadsheet, is an entry in a vocabulary list: a cell in Arabic, and its meaning in the others.
 */
export function splitOwn(text: string, layout: Layout): OwnLine[] {
  const parts: OwnLine[] = [];
  for (const row of text.split("\n")) {
    const cells = row.split(/[|\t]/);
    const t = cells.length > 1 ? (cells.find((cell) => /[\u0621-\u064A]/.test(cell)) ?? "") : row;
    const meaning = cells.filter((cell) => cell !== t && /\p{L}/u.test(cell)).map((cell) => cell.trim()).join(" · ");
    const before = parts.at(-1);
    if (t && meaning) parts.push({ t, g: meaning });
    else if (before?.g === null) before.t += "\n" + t;
    else parts.push({ t, g: null });
  }
  return parts.flatMap(({ t, g }) => cut(t, layout).map((line) => ({ t: line, g })));
}

/** Cleans a text of what this layout can't type and cuts it into lines. */
function cut(text: string, layout: Layout): string[] {
  const near = (c: string) => {
    const same = [c, ...(SAME.find((group) => group.includes(c)) ?? "")].filter((s) => strokeFor(layout, s));
    // Digits come in several scripts, and ک is how Persian writes ك: the one that needs no AltGr will do.
    return (/[\p{N}ک]/u.test(c) && same.find((s) => !strokeFor(layout, s)!.altgr)) || same[0];
  };
  const clean = (word: string): string => {
    let out = "";
    for (const c of word) {
      const typed = near(c);
      // Half a word is worse than none, so a foreign word goes whole. The stop after it stays.
      if (!typed && /\p{L}/u.test(c)) return word.match(/[.،؛؟!:]*$/)![0];
      if (!isMark(c) || /[\u0621-\u0652]$/.test(out)) out += typed ?? "";
    }
    return out;
  };

  // NFKC also turns presentation forms (ﻻ, ﷲ) into plain letters, and a lone mark into a space and a mark.
  const plain = text.normalize("NFKC").replace(/\u0640| +(?=[\u064B-\u0652])/g, "");
  const words = plain.split("\n").flatMap((row) => {
    // What was dropped can leave a stop adrift, at the start or after a space.
    const kept = row.split(/\s+/).map(clean).filter(Boolean).join(" ").replace(/^[ .،؛؟!:]+| +(?=[.،؛؟!:])/g, "");
    if (!/[\p{L}\p{N}]/u.test(kept)) return [];
    const parts = kept.match(/\S{1,42}/g)!; // words, with any longer than a row cut up
    return parts.map((w, i) => ({ w, size: size(w), ends: i === parts.length - 1 || /[.؟!]["»)\]]*$/.test(w) }));
  });

  // Cut where it costs least: lines should be full, and should end where a sentence or a row does.
  const cuts = [{ cost: 0, from: 0 }];
  words.forEach(({ ends }, last) => {
    let best = { cost: Infinity, from: last };
    let width = -1;
    let crosses = false;
    for (let from = last; from >= 0; from--) {
      width += words[from]!.size + 1;
      if (width > OWN_ROW) break;
      crosses ||= from < last && words[from]!.ends;
      const cost = cuts[from]!.cost + (1 - width / OWN_ROW) ** 2 + (ends ? 0 : crosses ? 0.7 : 0.2);
      if (cost < best.cost) best = { cost, from };
    }
    cuts.push(best);
  });
  const lines: string[] = [];
  for (let to = words.length; to > 0; to = cuts[to]!.from) {
    lines.push(words.slice(cuts[to]!.from, to).map((x) => x.w).join(" "));
  }
  return lines.reverse();
}
