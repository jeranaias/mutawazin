/**
 * The shared vocabulary of the app. Every module speaks these types.
 *
 * Keys are named by KeyboardEvent.code (their physical position), never by what the
 * operating system thinks they type. That is what lets someone learn a layout they
 * have not installed.
 */

export type Hand = "L" | "R";

/** 0 thumb, 1 index, 2 middle, 3 ring, 4 little */
export type Finger = 0 | 1 | 2 | 3 | 4;

export type LayoutId = "mutawazin" | "arabic101" | "mac";

/** What a key types, and what it types with Shift, AltGr or both held. */
export interface KeyDef {
  base: string;
  shift?: string;
  altgr?: string;
  altgrShift?: string;
}

export interface Layout {
  id: LayoutId;
  name: { en: string; ar: string };
  /** Who designed it, and its license. */
  credit?: string;
  /** KeyboardEvent.code → what that key types on this layout. */
  keys: Record<string, KeyDef>;
  /** Learning order. Each step is the set of characters introduced together. */
  steps: string[][];
}

/** How one character is typed on a given layout. */
export interface Stroke {
  code: string;
  shift: boolean;
  altgr: boolean;
  hand: Hand;
  finger: Finger;
}

/** One character the learner has to type. */
export interface Target {
  /** A single character (one code point), or " ". */
  char: string;
  /** Its UTF-16 offset in the line's text. */
  at: number;
  stroke: Stroke;
}

/** What the browser told us about a key press. */
export interface Press {
  code: string;
  key: string;
  shift: boolean;
  altgr: boolean;
  /** performance.now() */
  time: number;
}

export interface Word {
  /** Fully vowelled, pausal form: "كِتَاب". Strip the marks for the bare form. */
  w: string;
  /** Short English meaning: "book". */
  g: string;
}

export type Topic = "everyday" | "news" | "service" | "wisdom";

export interface Sentence {
  /** Fully vowelled, with case endings. */
  t: string;
  /** English translation. */
  g: string;
  topic: Topic;
}

export type Mode = "learn" | "words" | "sentences" | "own";
