/**
 * What practice adds up to: experience, levels, streaks and goals. Everything here is worked out
 * from what is saved, so there is no second set of numbers to go wrong.
 */
import { layoutList } from "../layouts";
import { isLearned } from "./course";
import { dateOf, type Saved } from "./store";

export interface Tally {
  xp: number;
  /** Typed right, in words of five keys. */
  words: number;
  /** The fastest line, in words a minute. */
  best: number;
  /** Lines without a slip. */
  clean: number;
  minutes: number;
  days: number;
  /** Days in a row up to today, or to yesterday while today can still be added. */
  streak: number;
  longest: number;
  /** Letters and vowel marks learned, on the layout where most are. */
  letters: number;
  marks: number;
  dailies: number;
}

/** Worth as much as a couple of lines. */
const DAILY = 50;

/** What an achievement can be about. */
export type Of = Exclude<keyof Tally, "xp" | "streak">;

/** Achievements for reaching each number, and what they are worth. The ids are typed, so that none goes without a name. */
const goals = <O extends Of, const Steps extends [at: number, xp: number][]>(of: O, ...steps: Steps) =>
  steps.map(([at, xp]) => ({ id: `${of}${at}` as `${O}${Steps[number][0]}`, of, at, xp }));

/** The achievements, each group in the order they are usually won. */
export const GROUPS = {
  speed: goals("best", [10, 50], [25, 100], [50, 200], [75, 500], [100, 1000]),
  accuracy: goals("clean", [1, 100], [25, 250], [100, 500]),
  letters: [...goals("letters", [18, 100], [36, 400]), ...goals("marks", [8, 300])],
  streak: goals("longest", [3, 75], [7, 150], [30, 500], [100, 2000]),
  words: goals("words", [100, 50], [1000, 150], [10_000, 500], [100_000, 5000]),
  days: goals("days", [1, 50], [10, 75], [50, 200], [100, 500]),
  time: goals("minutes", [60, 100], [600, 300], [3000, 1000], [6000, 3000]),
  daily: goals("dailies", [7, 100], [30, 300]),
};

export type Group = keyof typeof GROUPS;
export type GoalId = (typeof GROUPS)[Group][number]["id"];
export interface Goal {
  id: GoalId;
  of: Of;
  at: number;
  xp: number;
}
export const GOALS: Goal[] = Object.values(GROUPS).flat();
export function tally(s: Saved, today = dateOf()): Tally {
  const sum = (of: "hits" | "ms" | "clean") => s.days.reduce((n, d) => n + d[of], 0);
  const hits = sum("hits");
  const dates = [...new Set(s.days.map((d) => d.day))];
  const most = (kind: RegExp) =>
    Math.max(...layoutList.map((l) => l.steps.flat().filter((c) => kind.test(c) && isLearned(s.progress[l.id]?.memory[c])).length));
  const bonus = GOALS.reduce((n, g) => n + (s.won[g.id] ? g.xp : 0), 0);
  return {
    xp: hits + bonus + DAILY * s.dailies.length,
    words: Math.floor(hits / 5),
    best: Math.max(0, ...s.days.map((d) => d.best)),
    clean: sum("clean"),
    minutes: Math.floor(sum("ms") / 60_000),
    days: dates.length,
    ...streaks(dates, today),
    letters: most(/\p{L}/u),
    marks: most(/\p{M}/u),
    dailies: s.dailies.length,
  };
}

/** Days since 1970, so that neighbours differ by one. */
const index = (date: string) => Date.parse(date) / 86_400_000;

export function streaks(dates: string[], today: string): { streak: number; longest: number } {
  let run = 0;
  let longest = 0;
  let before = NaN;
  // A clock that was ahead can leave a date still to come.
  for (const day of dates.map(index).filter((d) => d <= index(today)).sort((a, b) => a - b)) {
    run = day === before + 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    before = day;
  }
  return { streak: index(today) - before <= 1 ? run : 0, longest };
}

/** Goals reached by now, whether or not they have been counted yet. */
export const won = (s: Saved, today = dateOf()): GoalId[] => {
  const all = tally(s, today);
  return GOALS.filter((g) => all[g.of] >= g.at).map((g) => g.id);
};

/** A key typed right is worth one point. Each level takes 300 more than the one before: some ten lines, then twenty, then thirty. */
const STEP = 300;
const upTo = (level: number) => (STEP / 2) * level * (level - 1);

export function levelAt(xp: number): { level: number; into: number; span: number } {
  const level = Math.floor((1 + Math.sqrt(1 + (8 * xp) / STEP)) / 2);
  return { level, into: xp - upTo(level), span: STEP * level };
}

/** Levels at which the learner gets a new title. */
export const TITLES = [1, 5, 10, 20, 35];
export const titleAt = (level: number) => TITLES.findLastIndex((from) => level >= from);
