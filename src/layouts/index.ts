import type { Finger, Hand, Layout, LayoutId, Stroke } from "../types";
import mutawazin from "./mutawazin.json";
import arabic101 from "./arabic101.json";
import mac from "./mac.json";

/** In the order the picker shows them. The first is the default. */
export const layoutList: Layout[] = [mutawazin as Layout, arabic101 as Layout, mac as Layout];

export const layoutById = (id: LayoutId): Layout => layoutList.find((l) => l.id === id) ?? layoutList[0]!;

/** Standard touch-typing columns: which finger reaches each key. */
const COLUMNS: [keys: string, hand: Hand, finger: Finger][] = [
  ["Backquote Digit1 KeyQ KeyA KeyZ", "L", 4],
  ["Digit2 KeyW KeyS KeyX", "L", 3],
  ["Digit3 KeyE KeyD KeyC", "L", 2],
  ["Digit4 Digit5 KeyR KeyT KeyF KeyG KeyV KeyB", "L", 1],
  ["Digit6 Digit7 KeyY KeyU KeyH KeyJ KeyN KeyM", "R", 1],
  ["Digit8 KeyI KeyK Comma", "R", 2],
  ["Digit9 KeyO KeyL Period", "R", 3],
  ["Digit0 Minus Equal KeyP BracketLeft BracketRight Backslash Semicolon Quote Slash", "R", 4],
  ["Space", "R", 0],
];

const reach = new Map(COLUMNS.flatMap(([keys, hand, finger]) => keys.split(" ").map((code) => [code, { hand, finger }] as const)));

export const fingerFor = (code: string) => reach.get(code);

/** The key each finger rests on. */
export const HOME: Record<Hand, Partial<Record<Finger, string>>> = {
  L: { 4: "KeyA", 3: "KeyS", 2: "KeyD", 1: "KeyF" },
  R: { 1: "KeyJ", 2: "KeyK", 3: "KeyL", 4: "Semicolon" },
};

/** What to hold for each of the things a key can type: Shift, AltGr. The easiest come first. */
const LEVELS = [["base", false, false], ["shift", true, false], ["altgr", false, true], ["altgrShift", true, true]] as const;

const strokes = new WeakMap<Layout, Map<string, Stroke>>();

/** How to type a character, or a pair such as لا that has its own key. Undefined if the layout can't. Prefers no Shift. */
export function strokeFor(layout: Layout, char: string): Stroke | undefined {
  let table = strokes.get(layout);
  if (!table) {
    table = new Map();
    for (const [level, shift, altgr] of LEVELS) {
      for (const [code, key] of Object.entries(layout.keys)) {
        const typed = key[level];
        const at = reach.get(code);
        if (!typed || !at || table.has(typed)) continue;
        table.set(typed, { code, shift, altgr, ...at });
      }
    }
    strokes.set(layout, table);
  }
  return table.get(char);
}

/** What a key types. Falls back to the plain letter when the shifted level is empty. */
export function charAt(layout: Layout, code: string, shift = false, altgr = false): string | undefined {
  const key = layout.keys[code];
  if (!key) return undefined;
  return (altgr && ((shift && key.altgrShift) || key.altgr)) || (shift && key.shift) || key.base;
}
