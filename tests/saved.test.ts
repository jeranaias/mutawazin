/** What is remembered between visits, and what it adds up to. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Memory } from "../src/engine/memory";
import { GOALS, levelAt, streaks, tally, titleAt, TITLES, won } from "../src/engine/rewards";
import { addDay, load, read, save, type Day, type Saved } from "../src/engine/store";
import { layoutList } from "../src/layouts";

const learned = (chars: string[], hits = 20): Memory => Object.fromEntries(chars.map((c) => [c, { hits, slips: 1, ms: 300, acc: 0.95 }]));
const line = (over = {}) => ({ ms: 30_000, hits: 60, presses: 63, wpm: 24, ...over });
const fresh = () => read('{"version":1}');

describe("storage", () => {
  let disk: Map<string, string>;
  const storage = (over: Partial<Storage> = {}) =>
    vi.stubGlobal("localStorage", { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v), ...over });
  const put = (value: unknown) => disk.set("mutawazin", typeof value === "string" ? value : JSON.stringify(value));

  beforeEach(() => {
    disk = new Map();
    storage();
  });
  afterEach(() => void vi.unstubAllGlobals());

  it("remembers everything in one key", () => {
    const s: Saved = {
      ...load(), layout: "arabic101", lang: "ar", theme: "light", sound: true, rain: true, keyboard: false, mode: "own", topic: "wisdom", harakat: true,
      texts: [{ id: 4, text: "كِتَاب", at: 7 }, { id: 2, text: "قلم", at: 0 }], text: 4, dailies: ["2026-01-05"], won: { best10: "2026-01-05" },
    };
    for (const { id } of layoutList) {
      s.progress[id] = { step: 3, memory: learned(["ا", "ب", " "]) };
      addDay(s, id, line());
    }
    save(s);
    expect([...disk.keys()]).toEqual(["mutawazin"]);
    expect(load()).toEqual(s);
    expect(read(JSON.stringify(s))).toEqual(s);
  });

  it("starts fresh when what is stored is missing, broken or from another version", () => {
    const s = load();
    expect(s).toMatchObject({ version: 1, lang: null, theme: "dark", sound: false, rain: false, keyboard: true, mode: "learn", harakat: false, texts: [], progress: {}, days: [], dailies: [], won: {} });
    for (const junk of ["{", "null", "[]", "7", '"x"', { version: 2, layout: "arabic101" }]) {
      put(junk);
      expect(load()).toEqual(s);
    }
  });

  it("keeps what an earlier version saved: one text, and days without records", () => {
    put({ version: 1, layout: "mac", mode: "own", own: "نص قديم", ownAt: 7, days: [{ day: "2026-01-05", layout: "mac", ms: 5, hits: 6, presses: 7 }] });
    expect(load()).toMatchObject({
      layout: "mac", mode: "own", texts: [{ id: 1, text: "نص قديم", at: 7 }], text: 1,
      days: [{ day: "2026-01-05", layout: "mac", ms: 5, hits: 6, presses: 7, best: 0, clean: 0 }],
    });
    put({ version: 1, own: "", ownAt: 0 });
    expect(load().texts).toEqual([]);
  });

  it("does not let one bad field take the rest with it", () => {
    const day = { day: "2026-01-05", layout: "arabic101", ms: 5, hits: 6, presses: 7, best: 8, clean: 1 };
    const memory = learned(["ا"]);
    put({
      version: 1, lang: "fr", theme: "blue", sound: 1, keyboard: null, layout: "qwerty", mode: 3, harakat: "yes", topic: "sport",
      texts: [{ id: 3, text: "نص", at: -2 }, { id: 5 }, null, "x"], text: "a",
      progress: { mutawazin: { step: -2, memory: { ...memory, ب: { hits: null, slips: 0, ms: 1, acc: 1 }, ت: null } }, mac: 5, arabic101: null },
      days: [day, null, { ...day, day: "yesterday" }, { ...day, ms: null }, { ...day, layout: "qwerty" }],
      dailies: ["2026-01-05", 7, "soon"], won: { best10: "2026-01-05", best25: true },
    });
    expect(load()).toEqual({
      ...fresh(), texts: [{ id: 3, text: "نص", at: 0 }], progress: { mutawazin: { step: 0, memory }, mac: { step: 0, memory: {} } },
      days: [day], dailies: ["2026-01-05"], won: { best10: "2026-01-05" },
    });
  });

  it("tells a saved copy from any other file", () => {
    for (const file of ["", "hello", "null", "[]", "{}", '{"version":2}', "7"]) expect(() => read(file), file).toThrow();
  });

  it("says so when storage is blocked or full, and never throws", () => {
    expect(save(load())).toBe(true);
    const no = () => {
      throw new DOMException("denied", "SecurityError");
    };
    storage({ setItem: no });
    expect(save(load())).toBe(false);
    storage({ getItem: no, setItem: no });
    expect(save(load())).toBe(false);
    vi.unstubAllGlobals();
    Object.defineProperty(globalThis, "localStorage", { get: no, configurable: true });
    expect(save(load())).toBe(false);
    delete (globalThis as { localStorage?: unknown }).localStorage;
    expect(save(load())).toBe(false);
  });

  it("gives each caller its own copy", () => {
    addDay(load(), "mutawazin", line());
    expect(load().days).toEqual([]);
  });

  it("adds up practice by local date and by layout", () => {
    const s = fresh();
    addDay(s, "mutawazin", line({ wpm: 20 }), new Date(2026, 0, 5, 0, 10));
    addDay(s, "mutawazin", line({ presses: 60, wpm: 31 }), new Date(2026, 0, 5, 23, 50));
    addDay(s, "arabic101", line(), new Date(2026, 0, 5, 23, 55));
    addDay(s, "mutawazin", line(), new Date(2026, 0, 6, 0, 5));
    expect(s.days).toEqual([
      { day: "2026-01-05", layout: "mutawazin", ms: 60_000, hits: 120, presses: 123, best: 31, clean: 1 },
      { day: "2026-01-05", layout: "arabic101", ms: 30_000, hits: 60, presses: 63, best: 24, clean: 0 },
      { day: "2026-01-06", layout: "mutawazin", ms: 30_000, hits: 60, presses: 63, best: 24, clean: 0 },
    ]);
  });

  it("keeps the days in order when the clock goes back", () => {
    const s = fresh();
    for (const date of [5, 8, 7, 8]) addDay(s, "mutawazin", line(), new Date(2026, 0, date, 12));
    expect(s.days.map((d) => d.day)).toEqual(["2026-01-05", "2026-01-07", "2026-01-08"]);
    put({ version: 1, days: [...s.days].reverse() });
    expect(load().days).toEqual(s.days);
  });

  it("does not open a lesson past the last one", () => {
    put({ version: 1, progress: { mutawazin: { step: 99, memory: {} } } });
    expect(load().progress.mutawazin!.step).toBe(layoutList.find((l) => l.id === "mutawazin")!.steps.length - 1);
  });

  it("does not take a very short line for a record", () => {
    const s = fresh();
    addDay(s, "mutawazin", line({ hits: 6, presses: 6, wpm: 140 }));
    expect(s.days[0]).toMatchObject({ hits: 6, best: 0, clean: 0 });
  });
});

describe("streaks", () => {
  const run = (from: string, days: number) => Array.from({ length: days }, (_, i) => new Date(Date.parse(from) + i * 86_400_000).toISOString().slice(0, 10));

  it("counts days in a row, and keeps yesterday's streak alive until today is over", () => {
    expect(streaks([], "2026-03-10")).toEqual({ streak: 0, longest: 0 });
    expect(streaks(["2026-03-10"], "2026-03-10")).toEqual({ streak: 1, longest: 1 });
    expect(streaks(run("2026-03-07", 3), "2026-03-10")).toEqual({ streak: 3, longest: 3 });
    expect(streaks(run("2026-03-06", 3), "2026-03-10")).toEqual({ streak: 0, longest: 3 });
    expect(streaks([...run("2026-02-01", 9), "2026-03-09", "2026-03-10"], "2026-03-10")).toEqual({ streak: 2, longest: 9 });
  });

  it("passes over a date still to come, which a clock set wrong can leave", () => {
    expect(streaks([...run("2026-03-08", 3), "2031-01-01"], "2026-03-10")).toEqual({ streak: 3, longest: 3 });
    expect(streaks(["2031-01-01"], "2026-03-10")).toEqual({ streak: 0, longest: 0 });
  });

  it("goes on over a new year, a leap day and a change of clocks, in any order", () => {
    expect(streaks(run("2027-12-28", 90).reverse(), "2028-03-26")).toEqual({ streak: 90, longest: 90 });
  });
});

describe("experience, levels and achievements", () => {
  const day = (over: Partial<Day> = {}): Day => ({ day: "2026-01-05", layout: "mutawazin", ms: 600_000, hits: 1000, presses: 1040, best: 22, clean: 3, ...over });
  const saved = (over: Partial<Saved> = {}): Saved => ({ ...fresh(), ...over });

  it("adds up both layouts, but counts a date once", () => {
    const s = saved({ days: [day(), day({ layout: "mac", best: 40, hits: 500 }), day({ day: "2026-01-06" })], dailies: ["2026-01-05"] });
    expect(tally(s, "2026-01-06")).toEqual({
      xp: 2500 + 50, words: 500, best: 40, clean: 9, minutes: 30, days: 2, streak: 2, longest: 2, letters: 0, marks: 0, dailies: 1,
    });
  });

  it("pays for an achievement once it is won", () => {
    const s = saved({ days: [day()] });
    const ids = won(s, "2026-01-05");
    expect(ids).toEqual(["best10", "clean1", "words100", "days1"]);
    const paid = tally({ ...s, won: Object.fromEntries(ids.map((id) => [id, "2026-01-05"])) }, "2026-01-05");
    expect(paid.xp - tally(s, "2026-01-05").xp).toBe(50 + 100 + 50 + 50);
  });

  it("has only achievements that can be won, on every layout", () => {
    expect(new Set(GOALS.map((g) => g.id)).size).toBe(GOALS.length);
    const days = Array.from({ length: 100 }, (_, i) => day({ day: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), best: 100, ms: 3_600_000, hits: 5000 }));
    for (const l of layoutList) {
      const s = saved({ days, dailies: days.map((d) => d.day), progress: { [l.id]: { step: 0, memory: learned(l.steps.flat()) } } });
      expect(won(s, "2026-04-10"), l.id).toEqual(GOALS.map((g) => g.id));
    }
  });

  it("raises the level as experience grows, each level longer than the last", () => {
    expect(levelAt(0)).toEqual({ level: 1, into: 0, span: 300 });
    expect(levelAt(299)).toEqual({ level: 1, into: 299, span: 300 });
    expect(levelAt(300)).toEqual({ level: 2, into: 0, span: 600 });
    let before = levelAt(0);
    for (let xp = 1; xp < 200_000; xp += 7) {
      const now = levelAt(xp);
      expect(now.into).toBeGreaterThanOrEqual(0);
      expect(now.into).toBeLessThan(now.span);
      expect(now.level - before.level).toBeOneOf([0, 1]);
      before = now;
    }
    expect(before.level).toBeGreaterThan(TITLES.at(-1)!);
    expect([1, 4, 5, 19, 20, 60].map(titleAt)).toEqual([0, 0, 1, 2, 3, 4]);
  });
});
