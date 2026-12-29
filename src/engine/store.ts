/** What is remembered between visits: one localStorage key, on this device only. */
import { layoutList } from "../layouts";
import type { LayoutId, Mode, Topic } from "../types";
import type { Progress } from "./course";
import type { CharRecord } from "./memory";

/** One day's practice on one layout. */
export interface Day {
  /** Local date, YYYY-MM-DD. */
  day: string;
  layout: LayoutId;
  ms: number;
  hits: number;
  presses: number;
  /** The fastest line, in words a minute. */
  best: number;
  /** Lines without a slip. */
  clean: number;
}

/** A text the learner has added. */
export interface Text {
  id: number;
  text: string;
  /** Which of its lines comes next. */
  at: number;
}

export interface Saved {
  version: 1;
  /** null until the learner chooses: follow the browser. */
  lang: "en" | "ar" | null;
  theme: "dark" | "light";
  sound: boolean;
  rain: boolean;
  /** Whether practice shows the keyboard. */
  keyboard: boolean;
  layout: LayoutId;
  mode: Mode;
  harakat: boolean;
  topic: Topic;
  texts: Text[];
  /** The text that "own" practice uses. */
  text: number;
  progress: Partial<Record<LayoutId, Progress>>;
  days: Day[];
  /** Dates on which the daily challenge was finished. */
  dailies: string[];
  /** Goals reached, and when. */
  won: Record<string, string>;
}

export const KEY = "mutawazin";
const LAYOUTS = layoutList.map((l) => l.id);

/** Defaults when there is nothing saved, it can't be read, or storage is blocked. */
export function load(): Saved {
  try {
    return read(localStorage.getItem(KEY) ?? "");
  } catch {
    return toSaved({});
  }
}

/** False when storage is full or blocked. Practice still works; it just won't be remembered. */
export function save(s: Saved): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

/** Reads a saved copy. Throws if it isn't one. */
export function read(json: string): Saved {
  const found = JSON.parse(json);
  if (found?.version !== 1) throw new Error("Not a copy of Mutawazin's data");
  return toSaved(found);
}

/** One bad field costs only itself. */
function toSaved(s: Record<string, any>): Saved {
  const list = (value: unknown): any[] => (Array.isArray(value) ? value : []);
  // An earlier version kept a single text.
  const texts = list(s.texts ?? (s.own && [{ id: 1, text: s.own, at: s.ownAt }]));
  return {
    version: 1,
    lang: oneOf(s.lang, ["en", "ar"], null),
    theme: oneOf(s.theme, ["dark", "light"], "dark"),
    sound: s.sound === true,
    rain: s.rain === true,
    keyboard: s.keyboard !== false,
    layout: oneOf(s.layout, LAYOUTS, "mutawazin"),
    mode: oneOf(s.mode, ["learn", "words", "sentences", "own"], "learn"),
    harakat: s.harakat === true,
    topic: oneOf(s.topic, ["everyday", "news", "service", "wisdom"], "everyday"),
    texts: texts.filter((t) => t && typeof t.text === "string" && t.text).map((t, i) => ({ id: toIndex(t.id) || i + 1, text: t.text, at: toIndex(t.at) })),
    text: toIndex(s.text) || 1,
    progress: Object.fromEntries(layoutList.filter((l) => s.progress?.[l.id]).map((l) => [l.id, toProgress(s.progress[l.id], l.steps.length)])),
    days: list(s.days).filter(isDay).map((d) => ({ ...d, best: toCount(d.best), clean: toCount(d.clean) })).sort(byDay),
    dailies: list(s.dailies).filter(isDate),
    won: Object.fromEntries(Object.entries<string>(s.won ?? {}).filter(([, day]) => isDate(day))),
  };
}

/** Today's date where the learner is. toISOString would give London's. */
export function dateOf(now = new Date()): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/** Adds one finished line to the day's practice. */
export function addDay(s: Saved, layout: LayoutId, line: { ms: number; hits: number; presses: number; wpm: number }, now = new Date()): void {
  const day = dateOf(now);
  let today = s.days.find((d) => d.day === day && d.layout === layout);
  if (!today) {
    s.days.push((today = { day, layout, ms: 0, hits: 0, presses: 0, best: 0, clean: 0 }));
    s.days.sort(byDay); // a clock can be set back, and a flight can go west over the date line
  }
  today.ms += line.ms;
  today.hits += line.hits;
  today.presses += line.presses;
  if (line.hits >= FAIR) {
    today.best = Math.max(today.best, line.wpm);
    today.clean += Number(line.hits === line.presses);
  }
}
/** Too few keys to call it a record. */
const FAIR = 15;

const byDay = (a: Day, b: Day) => a.day.localeCompare(b.day);

const oneOf = <T, D>(value: unknown, allowed: T[], otherwise: D): T | D =>
  allowed.includes(value as T) ? (value as T) : otherwise;

const toCount = (value: unknown): number => (Number.isFinite(value) && (value as number) >= 0 ? (value as number) : 0);
const toIndex = (value: unknown): number => (Number.isInteger(value) ? toCount(value) : 0);
const areNumbers = (...values: unknown[]) => values.every((v) => Number.isFinite(v) && (v as number) >= 0);

function toProgress(p: any, steps: number): Progress {
  const records = Object.entries<CharRecord>(p.memory ?? {});
  return {
    step: Math.min(toIndex(p.step), steps - 1),
    memory: Object.fromEntries(records.filter(([, r]) => r && areNumbers(r.hits, r.slips, r.ms, r.acc))),
  };
}

const isDate = (d: unknown): d is string => typeof d === "string" && /^\d{4}-\d\d-\d\d$/.test(d);
const isDay = (d: any): d is Day => isDate(d?.day) && LAYOUTS.includes(d.layout) && areNumbers(d.ms, d.hits, d.presses);
