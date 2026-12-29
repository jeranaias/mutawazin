/** The drawing of the line: every character must have its own outline, in the right place. */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import sentences from "../src/content/sentences.json";
import words from "../src/content/words.json";
import { layoutList } from "../src/layouts";
import { loadNaskh, shape } from "../src/shape/naskh";

beforeAll(() => loadNaskh("data:font/ttf;base64," + readFileSync("public/fonts/naskh.ttf", "base64")));

/** Left edge of the outline that stands for each character. */
const lefts = (word: string) => [...word].map((_, at) => shape(word).glyphs.find((g) => g.ats.includes(at))!.x);

describe("shape", () => {
  it("gives every character in the content an outline to color", () => {
    for (const word of [...words.map((x) => x.w), ...sentences.flatMap((x) => x.t.split(" "))]) {
      const covered = new Set(shape(word).glyphs.flatMap((g) => g.ats));
      expect([...covered].sort((a, b) => a - b), word).toEqual([...word].map((_, at) => at));
    }
  });

  it("has a glyph for everything the layouts can type", () => {
    const missing = shape("\uE000").glyphs[0]!.d; // the box a font draws for a character it lacks
    for (const { id, keys } of layoutList) {
      for (const char of Object.values(keys).flatMap((key) => Object.values(key)).join("")) {
        expect(char === " " || shape(char).glyphs[0]!.d !== missing, `${id} ${char}`).toBe(true);
      }
    }
  });

  it("cuts لا in two, one part for each letter", () => {
    const { glyphs } = shape("لا");
    expect(glyphs.map((g) => g.ats)).toEqual([[0], [1]]);
    expect(glyphs[0]!.slice![0]).toBeGreaterThan(glyphs[1]!.slice![0]); // lam is the right-hand part
  });

  it("sets letters right to left and numbers left to right", () => {
    const [seen, noon] = lefts("سن");
    expect(seen).toBeGreaterThan(noon!);
    for (const number of ["٢٠٢٦", "2026", "٢٩/١٢", "٣٫٥"]) {
      expect(lefts(number), number).toEqual(lefts(number).toSorted((a, b) => a - b));
    }
  });

  it("puts a number inside a word where Arabic readers expect it", () => {
    const [open, two, zero, close] = lefts("(٢٠)");
    expect([close, two, zero, open]).toEqual([close, two, zero, open].toSorted((a, b) => a! - b!));
    const [fifty, , percent] = lefts("٥٠٪");
    expect(percent).toBeLessThan(fifty!);
  });
});
