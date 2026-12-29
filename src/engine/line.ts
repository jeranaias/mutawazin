/** One line of text being typed: what is due next, and what each key press does to it. */
import { charAt, fingerFor, strokeFor } from "../layouts";
import type { Layout, Press, Target } from "../types";

const SHADDA = "\u0651";
/** The most a gap between two keys counts for. After that the learner has stopped to do something else. */
const PAUSE = 5000;

export const isMark = (c: string): boolean => /^[\u064B-\u0652]$/.test(c);

/** The bare form: without vowel marks, tatweel or dagger alef. */
export function strip(text: string): string {
  return text.replace(/[\u064B-\u0652\u0640\u0670]/g, "");
}

export interface Line {
  /** NFC; exactly what is drawn. */
  text: string;
  /** In typing order, which for marks is not always text order. */
  targets: Target[];
  /** Index of the next target. */
  pos: number;
  /** Wrong presses per target. */
  slips: number[];
  /** First and latest correct press. A break moves the first one on, so that only PAUSE of it counts. */
  startedAt: number | null;
  lastAt: number | null;
  /** Hits and slips together. */
  presses: number;
}

export function startLine(text: string, layout: Layout): Line {
  const nfc = text.normalize("NFC");
  const targets: Target[] = [];
  for (const { 0: run, index } of nfc.matchAll(/[\u064B-\u0652]+|[^]/gu)) {
    const chars = [...run].map((char, i) => ({ char, at: index + i }));
    // NFC stores a vowel before its shadda. People type the shadda first.
    chars.sort((a, b) => Number(b.char === SHADDA) - Number(a.char === SHADDA));
    for (const c of chars) {
      const stroke = strokeFor(layout, c.char);
      if (stroke) targets.push({ ...c, stroke });
    }
  }
  // Arabic 101 has a key for لا, so point to that one. Typing the two letters works as well.
  targets.forEach((t, i) => {
    const after = targets[i + 1];
    if (after?.at === t.at + 1) t.stroke = strokeFor(layout, t.char + after.char) ?? t.stroke;
  });
  return { text: nfc, targets, pos: 0, slips: targets.map(() => 0), startedAt: null, lastAt: null, presses: 0 };
}

/** "done" is the hit that finishes the line. Anything pressed after it is ignored. */
export type Outcome = "hit" | "slip" | "ignored" | "done";

export interface PressResult {
  outcome: Outcome;
  /** What the key types. On a hit, exactly the characters it completed. */
  typed: string | null;
  /** The character that was due (the first of them, if the key completed two). */
  target: Target | null;
  /** Milliseconds since the previous hit; null for a line's first hit, after a break, and for slips. */
  latency: number | null;
}

export function press(line: Line, p: Press, layout: Layout): PressResult {
  const typed = output(p, layout);
  const due = line.targets[line.pos] ?? null;
  // People hit space between lines out of habit.
  const habit = typed === " " && line.startedAt === null && due?.char !== " ";
  if (!typed || !due || habit) return { outcome: "ignored", typed, target: due, latency: null };

  bringForward(line, typed);
  const count = [...typed].length;
  const done = line.targets.slice(line.pos, line.pos + count);
  if (done.map((t) => t.char).join("") !== typed) {
    line.slips[line.pos]! += 1;
    line.presses += 1;
    return { outcome: "slip", typed, target: due, latency: null };
  }

  const reach = fingerFor(p.code);
  for (const t of done) {
    // Where there are two ways to type لا, the hand that did it may not be the one we expected.
    if (reach && t.stroke.code !== p.code) t.stroke = { code: p.code, shift: p.shift, altgr: p.altgr, ...reach };
  }
  const gap = line.lastAt === null ? null : p.time - line.lastAt;
  const pause = gap !== null && gap > PAUSE;
  line.startedAt = (line.startedAt ?? p.time) + (pause ? gap - PAUSE : 0);
  line.lastAt = p.time;
  line.pos += count;
  line.presses += count;
  return {
    outcome: line.pos === line.targets.length ? "done" : "hit",
    typed,
    target: done[0]!,
    latency: pause ? null : gap,
  };
}

/** What a press types on this layout, or null for keys that type nothing. */
function output(p: Press, layout: Layout): string | null {
  if (p.code && p.code !== "Unidentified") return charAt(layout, p.code, p.shift, p.altgr) || null;
  // Soft keyboards name no key, only the text. "Shift" and "Backspace" are names, not text.
  return /^[A-Z][A-Za-z0-9]+$/.test(p.key) ? null : p.key.normalize("NFC") || null;
}

/** Marks on one letter can be typed in any order: if a later one was typed, make it the next target. */
function bringForward(line: Line, typed: string): void {
  const { targets, slips, pos, text } = line;
  const due = targets[pos]!;
  if (due.char === typed || !isMark(due.char) || !isMark(typed)) return;
  const from = targets.findIndex((t, i) => i > pos && t.char === typed);
  if (from < 0) return;
  const between = text.slice(Math.min(due.at, targets[from]!.at), Math.max(due.at, targets[from]!.at));
  if (![...between].every(isMark)) return; // it belongs to another letter
  targets.splice(pos, 0, ...targets.splice(from, 1));
  slips.splice(pos, 0, ...slips.splice(from, 1));
}

/** Speed in words of five keystrokes. The clock starts with the first hit, so that one is given the average time of the rest. */
export function result(line: Line): { wpm: number; accuracy: number; ms: number } {
  const timed = (line.lastAt ?? 0) - (line.startedAt ?? 0);
  const ms = timed > 0 ? (timed * line.pos) / (line.pos - 1) : 0;
  return {
    wpm: ms > 0 ? line.pos / 5 / (ms / 60_000) : 0,
    accuracy: line.presses ? line.pos / line.presses : 0,
    ms,
  };
}
