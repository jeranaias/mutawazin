/** The layouts: each one teaches every letter and mark once, and can type what it teaches. */
import { describe, expect, it } from "vitest";
import { fingerFor, layoutById, layoutList, strokeFor } from "../src/layouts";

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => String.fromCodePoint(from + i));
/** The 36 letters, ء to غ and ف to ي, and then the 8 marks. */
const LETTERS_AND_MARKS = [...range(0x0621, 0x063a), ...range(0x0641, 0x0652)];

describe.each(layoutList.map((l) => [l.id, l] as const))("%s", (_, layout) => {
  const taught = layout.steps.flat();

  it("teaches every letter and mark once, in 22 steps", () => {
    expect(layout.steps.length).toBe(22);
    expect(new Set(taught).size).toBe(taught.length);
    expect(taught.filter((c) => LETTERS_AND_MARKS.includes(c)).sort()).toEqual(LETTERS_AND_MARKS);
  });

  it("can type everything it teaches, each with a single key", () => {
    expect(taught.filter((c) => !strokeFor(layout, c))).toEqual([]);
  });

  it("has only keys the app can show, and no character in two places without Shift", () => {
    expect(Object.keys(layout.keys).filter((code) => !fingerFor(code))).toEqual([]);
    const plain = Object.values(layout.keys).map((key) => key.base);
    expect(new Set(plain).size).toBe(plain.length);
  });
});

describe("arabic101", () => {
  // Checked key by key against KBDA1.DLL, the file in Windows itself. These are the two it is easy to get wrong.
  it("has curly quotes on Shift+U and Shift+M", () => {
    const { KeyU, KeyM } = layoutById("arabic101").keys;
    expect([KeyU?.shift, KeyM?.shift]).toEqual(["\u2018", "\u2019"]);
  });
});
