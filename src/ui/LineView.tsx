/** The line being typed, drawn as outlines so each stroke can take the color of its hand. */
import type { JSX } from "preact";
import { useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Line } from "../engine/line";
import { EM, shape, type Glyph } from "../shape/naskh";

const ASCENT = 1.12; // of the em: room for a shadda and fatha over an alef
const DESCENT = 0.72;
const LEADING = ASCENT + DESCENT;
const GAP = 0.3;

interface Placed extends Glyph {
  /** Offset of the word in the line, so `ats` become line offsets. */
  from: number;
  left: number;
  row: number;
}

interface Setting {
  glyphs: Placed[];
  rows: number[]; // widths
  size: number;
}

/** Set the line in one row if it can be at least `min` pixels, or in as many rows as it needs. */
function set(text: string, room: { width: number; height: number }, max: number, min: number): Setting {
  const words = [...text.matchAll(/\S+/g)].map((m) => ({ from: m.index, ...shape(m[0]) }));
  const gap = GAP * EM;
  const span = (a: number, b: number) => words.slice(a, b).reduce((sum, w) => sum + w.width, gap * (b - a - 1));

  let breaks = [0, words.length];
  let size = 0;
  for (let count = 1; count <= 4 && size < min; count++) {
    const tried = evenly(words.length, count, span);
    const widest = Math.max(...tried.slice(1).map((end, i) => span(tried[i]!, end)));
    const fits = Math.min(max, (room.width / widest) * EM, room.height / (count * LEADING));
    if (fits > size) [size, breaks] = [fits, tried];
  }

  const rows = breaks.slice(1).map((end, i) => span(breaks[i]!, end));
  const glyphs: Placed[] = [];
  rows.forEach((width, row) => {
    let left = width; // right to left
    for (const word of words.slice(breaks[row], breaks[row + 1])) {
      left -= word.width;
      for (const g of word.glyphs) glyphs.push({ ...g, from: word.from, left, row });
      left -= gap;
    }
  });
  return { glyphs, rows, size };
}

/** Row boundaries that make the widest row as narrow as possible. Few words, so try them all. */
function evenly(n: number, rows: number, span: (a: number, b: number) => number): number[] {
  let best = [0, n];
  let least = Infinity;
  const walk = (at: number, left: number, path: number[], widest: number) => {
    if (left <= 1) {
      const w = Math.max(widest, span(at, n));
      if (w < least) [least, best] = [w, [...path, n]];
      return;
    }
    for (let next = at + 1; next <= n - left + 1; next++) walk(next, left - 1, [...path, next], Math.max(widest, span(at, next)));
  };
  walk(0, Math.min(rows, n), [0], 0);
  return best;
}

/** `max` is the largest size in pixels. Without it, the size follows the width of the page. A line changes in place, so `tick` says when to draw it again. */
export function LineView({ line, label, max }: { line: Line; tick: number; label: string; max?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ width: 0, height: 0 });

  useLayoutEffect(() => {
    const node = box.current!;
    const observer = new ResizeObserver(() => setRoom({ width: node.clientWidth, height: node.clientHeight }));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const setting = useMemo(
    () => (room.width && line.text ? set(line.text, room, max ?? Math.min(150, 40 + room.width * 0.06), Math.min(60, 24 + room.width * 0.04)) : null),
    [line.text, room, max],
  );
  return (
    <div class={`line ${line.presses > line.pos ? "marred" : ""}`} ref={box} role="img" aria-label={label} lang="ar">
      {setting && <Drawing key={line.text} setting={setting} line={line} />}
    </div>
  );
}

function Drawing({ setting: { glyphs, rows, size }, line }: { setting: Setting; line: Line }) {
  const typed = new Map<number, { hand: string; clean: boolean }>();
  line.targets.slice(0, line.pos).forEach((t, i) => typed.set(t.at, { hand: t.stroke.hand, clean: !line.slips[i] }));
  const next = line.targets[line.pos];

  const width = Math.max(...rows);
  const height = rows.length * LEADING * EM;
  const baseline = (row: number) => (row * LEADING + ASCENT) * EM;
  const inset = (row: number) => (width - rows[row]!) / 2;
  const at = next && caret(glyphs, line.text, next.at);
  const r = Math.max(0.062, 5 / size) * EM;

  const lit: JSX.Element[] = [];
  const unlit: JSX.Element[] = [];
  glyphs.forEach((g, i) => {
    const states = g.ats.map((o) => typed.get(g.from + o));
    const done = states.every(Boolean);
    const clean = states.every((s) => s?.clean);
    const now = g.ats.some((o) => g.from + o === next?.at);
    (done ? lit : unlit).push(
      <g key={i} transform={`translate(${inset(g.row) + g.left + g.x} ${baseline(g.row) - g.y}) scale(1 -1)`}>
        {g.slice && <clipPath id={`slice${i}`}><rect x={g.slice[0]} y={-EM} width={g.slice[1] - g.slice[0]} height={3 * EM} /></clipPath>}
        <path d={g.d} class={done ? `typed ${states[0]!.hand}${clean ? "" : " slipped"}` : now ? "now" : undefined} clip-path={g.slice && `url(#slice${i})`} />
      </g>,
    );
  });

  return (
    <svg width={(width / EM) * size} height={(height / EM) * size} viewBox={`0 0 ${width} ${height}`}>
      <g class="unlit">{unlit}</g>
      <g class="lit">{lit}</g>
      {next && at && (
        <path
          class={`caret ${next.char === " " ? "" : next.stroke.hand}`}
          d={`M0 ${-r}L${r} 0L0 ${r}L${-r} 0Z`}
          style={{ transform: `translate(${inset(at.row) + at.x}px, ${baseline(at.row) + at.y}px)` }}
        />
      )}
    </svg>
  );
}

const middle = (g: Glyph) => (g.slice ? (Math.max(0, g.slice[0]) + Math.min(g.width, g.slice[1])) / 2 : g.width / 2);

/** Where the diamond sits: under a letter, on a mark's side of it, or in the gap for a space. */
function caret(glyphs: Placed[], text: string, at: number) {
  const own = glyphs.find((g) => g.ats.some((o) => g.from + o === at));
  const row = (own ?? glyphs.filter((g) => g.from < at).pop())?.row;
  const line = glyphs.filter((g) => g.row === row);
  // Clear of the whole row, so it only ever moves sideways.
  const under = Math.min(0.62 * EM, 0.17 * EM - Math.min(...line.map((g) => g.low)));
  const over = Math.max(...line.map((g) => g.high)) + 0.15 * EM;
  if (!own) {
    const before = glyphs.filter((g) => g.from < at).pop();
    return before && { x: before.left - (GAP * EM) / 2, y: under, row: before.row };
  }
  if (!own.mark) return { x: own.left + own.x + middle(own), y: under, row: own.row };
  const letter = glyphs.filter((g) => !g.mark && g.from === own.from && g.ats[0]! < own.ats[0]!).pop() ?? own;
  const below = "\u0650\u064D".includes(text[at]!);
  return { x: letter.left + letter.x + middle(letter), y: below ? under : -over, row: own.row };
}
