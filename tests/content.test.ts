/** The words and sentences: well formed, and typeable on every layout. */
import { describe, expect, it } from "vitest";
import sentences from "../src/content/sentences.json";
import words from "../src/content/words.json";
import { layoutList as layouts } from "../src/layouts";
import type { Layout } from "../src/types";
const MARKS = /[\u064B-\u0652]/g;
const bare = (s: string) => s.replace(MARKS, "");
const isMark = (c: string) => /[\u064B-\u0652]/.test(c);

/** Every character a layout can produce, including the parts of two-letter keys such as لا. */
const typeable = (l: Layout) =>
  new Set(Object.values(l.keys).flatMap((k) => [...(k.base ?? ""), ...(k.shift ?? ""), ...(k.altgr ?? "")]));

/** What is wrong with the marks in a vowelled token, or null. */
function markProblem(token: string): string | null {
  const chars = [...token];
  if (isMark(chars[0]!)) return "starts with a mark";
  let run: string[] = [];
  for (const c of [...chars, "\u0627"]) {
    if (isMark(c)) {
      run.push(c);
      continue;
    }
    const vowels = run.filter((m) => m !== "\u0651");
    if (vowels.length > 1) return "two vowels on one letter";
    if (run.length - vowels.length > 1) return "two shaddas on one letter";
    if (run.includes("\u0651") && run.includes("\u0652")) return "shadda with sukun";
    run = [];
  }
  return null;
}

describe("words", () => {
  it("has at least 700, each with a short meaning", () => {
    expect(words.length).toBeGreaterThanOrEqual(700);
    expect(words.filter((x) => !x.g?.trim() || x.g.length > 28).map((x) => `${x.w}: ${x.g}`)).toEqual([]);
  });

  it("uses only letters and marks, in NFC, 2 to 9 letters long", () => {
    const bad = words.filter(
      ({ w }) => w !== w.normalize("NFC") || !/^[\u0621-\u063A\u0641-\u0652]+$/.test(w) || w.includes("\u0640") || bare(w).length < 2 || bare(w).length > 9,
    );
    expect(bad.map((x) => x.w)).toEqual([]);
  });

  it("has no two words that look the same without marks", () => {
    const seen = new Map<string, string>();
    const clashes: string[] = [];
    for (const { w } of words) {
      const b = bare(w);
      if (seen.has(b)) clashes.push(`${seen.get(b)} / ${w}`);
      seen.set(b, w);
    }
    expect(clashes).toEqual([]);
  });

  it("has well-formed marks", () => {
    expect(words.map(({ w }) => [w, markProblem(w)]).filter(([, p]) => p)).toEqual([]);
  });

  it("is vowelled: no word of three or more letters without a mark", () => {
    expect(words.filter(({ w }) => bare(w).length > 2 && bare(w) === w).map((x) => x.w)).toEqual([]);
  });

  for (const l of layouts) {
    it(`can all be typed on ${l.id}`, () => {
      const can = typeable(l);
      expect(words.filter(({ w }) => [...w].some((c) => !can.has(c))).map((x) => x.w)).toEqual([]);
    });

    it(`gives every letter step on ${l.id} at least 8 words from known letters`, () => {
      const known = new Set<string>();
      const thin: string[] = [];
      l.steps.forEach((step, i) => {
        step.forEach((c) => known.add(c));
        const fresh = step.filter((c) => /[\u0621-\u064A]/.test(c));
        // Step 1 is two letters (لا is the only word) and mark or punctuation steps reuse known words.
        if (i === 0 || fresh.length === 0) return;
        const usable = words.filter(({ w }) => [...bare(w)].every((c) => known.has(c)));
        for (const c of fresh) {
          const n = usable.filter(({ w }) => w.includes(c)).length;
          if (n < 4) thin.push(`step ${i + 1} ${c}: ${n} words`);
        }
        const n = usable.filter(({ w }) => fresh.some((c) => w.includes(c))).length;
        if (n < 8) thin.push(`step ${i + 1} (${step.join(" ")}): ${n} words`);
      });
      expect(thin).toEqual([]);
    });
  }
});

describe("sentences", () => {
  it("has at least 30 on each topic, each translated", () => {
    for (const topic of ["everyday", "news", "service", "wisdom"]) {
      expect(sentences.filter((s) => s.topic === topic).length, topic).toBeGreaterThanOrEqual(30);
    }
    expect(sentences.filter((s) => !s.g?.trim()).map((s) => s.t)).toEqual([]);
  });

  it("fits one line: 3 to 9 words and at most 48 characters without marks, or a little more for verse", () => {
    const bad = sentences.filter((s) => {
      const n = s.t.split(" ").length;
      const [words, length] = s.topic === "wisdom" ? [12, 60] : [9, 48];
      return n < 3 || n > words || bare(s.t).length > length;
    });
    expect(bad.map((s) => s.t)).toEqual([]);
  });

  it("uses only letters, marks, single spaces and ، . ؟ in NFC", () => {
    const bad = sentences.filter(
      ({ t }) => t !== t.normalize("NFC") || !/^[\u0621-\u063A\u0641-\u0652 ،.؟]+$/.test(t) || t.includes("\u0640") || /  |^ | $/.test(t),
    );
    expect(bad.map((s) => s.t)).toEqual([]);
  });

  it("has well-formed marks and no duplicates", () => {
    const bad = sentences.flatMap(({ t }) => t.split(" ").map((w) => [w, markProblem(w)])).filter(([, p]) => p);
    expect(bad).toEqual([]);
    expect(new Set(sentences.map((s) => bare(s.t))).size).toBe(sentences.length);
  });

  for (const l of layouts) {
    it(`can all be typed on ${l.id}`, () => {
      const can = typeable(l);
      expect(sentences.filter(({ t }) => [...t].some((c) => !can.has(c))).map((s) => s.t)).toEqual([]);
    });
  }
});
