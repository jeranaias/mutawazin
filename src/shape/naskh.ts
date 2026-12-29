/**
 * Turns Arabic words into outlines, one per keystroke.
 *
 * The browser can draw joined Arabic, but it can't color a vowel mark separately from its
 * letter, or half of لا. HarfBuzz gives us each glyph and the characters it came from, so
 * every stroke on screen can answer to the key that typed it.
 */
import type * as HarfBuzz from "harfbuzzjs";

export interface Glyph {
  /** SVG path in font units, y pointing up. */
  d: string;
  /** Offsets in the word of the characters this outline stands for. Usually one. */
  ats: number[];
  x: number;
  y: number;
  width: number;
  /** Lowest and highest points of the outline. */
  low: number;
  high: number;
  mark: boolean;
  /** Show only this vertical slice, for one letter's share of a joined shape such as لا. */
  slice?: [from: number, to: number];
}

export interface Shape {
  glyphs: Glyph[];
  width: number;
}

const isMark = (c: string) => /[\u064B-\u0655\u0670]/.test(c);

let hb: typeof HarfBuzz;
let font: HarfBuzz.Font;
export let EM = 2048;

/** `share` gets the file as soon as it is here, for anything else that is set in this typeface. */
export async function loadNaskh(url: string, share?: (file: ArrayBuffer) => void): Promise<void> {
  const load = async () => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Font: ${response.status}`);
    const file = await response.arrayBuffer();
    share?.(file);
    return file;
  };
  const [library, file] = await Promise.all([import("harfbuzzjs"), load()]);
  hb = library;
  const face = new hb.Face(new hb.Blob(file));
  EM = face.upem;
  font = new hb.Font(face);
}

/** Numbers read left to right even inside Arabic, so a word is shaped as numbers and the rest. */
const RUNS = /[0-9\u0660-\u0669]+(?:[.,:/\u066B\u066C][0-9\u0660-\u0669]+)*|[^0-9\u0660-\u0669]+/g;

const cache = new Map<string, Shape>();

export function shape(word: string): Shape {
  const known = cache.get(word);
  if (known) return known;

  const result: Shape = { glyphs: [], width: 0 };
  // The first run sits furthest right, so lay them out from the last.
  for (const { 0: text, index } of [...word.matchAll(RUNS)].reverse()) {
    const { glyphs, width } = shapeRun(text);
    result.glyphs.unshift(...glyphs.map((g) => ({ ...g, x: g.x + result.width, ats: g.ats.map((at) => at + index) })));
    result.width += width;
  }
  cache.set(word, result);
  return result;
}

function shapeRun(word: string): Shape {
  const buffer = new hb.Buffer();
  buffer.addText(word);
  buffer.setDirection(/^[0-9\u0660-\u0669]/.test(word) ? hb.Direction.LTR : hb.Direction.RTL);
  buffer.guessSegmentProperties();
  buffer.setClusterLevel(1); // keep marks apart from their letters
  hb.shape(font, buffer);
  const infos = buffer.getGlyphInfos();
  const positions = buffer.getGlyphPositions();
  // Glyphs come out left to right. Collect them by cluster, back in reading order.
  const clusters = new Map<number, Glyph[]>();
  let pen = 0;
  infos.forEach((info, i) => {
    const p = positions[i]!;
    const d = font.glyphToPath(info.codepoint);
    // Paths are absolute M, L, Q and C commands, so every second number is a height.
    const heights = (d.match(/-?[\d.]+/g) ?? []).filter((_, n) => n % 2).map(Number);
    const glyph: Glyph = {
      d,
      low: Math.min(0, ...heights) + p.yOffset,
      high: Math.max(0, ...heights) + p.yOffset,
      ats: [],
      x: pen + p.xOffset,
      y: p.yOffset,
      width: p.xAdvance,
      mark: p.xAdvance === 0,
    };
    pen += p.xAdvance;
    clusters.set(info.cluster, [glyph, ...(clusters.get(info.cluster) ?? [])]);
  });

  const starts = [...clusters.keys()].sort((a, b) => a - b);
  const glyphs = starts.flatMap((start, i) => {
    const end = starts[i + 1] ?? word.length;
    const offsets = Array.from({ length: end - start }, (_, k) => start + k);
    return assign(
      clusters.get(start)!,
      offsets.filter((o) => !isMark(word[o]!)),
      offsets.filter((o) => isMark(word[o]!)),
    );
  });

  return { glyphs, width: pen };
}

/** Share a cluster's characters out among its glyphs. */
function assign(glyphs: Glyph[], letters: number[], marks: number[]): Glyph[] {
  const bodies = glyphs.filter((g) => !g.mark);
  const signs = glyphs.filter((g) => g.mark);
  const out: Glyph[] = [];

  if (bodies.length === 1 && letters.length > 1) {
    // One shape for several letters: cut it into equal slices, right to left.
    const body = bodies[0]!;
    const part = body.width / letters.length;
    letters.forEach((at, i) => {
      const right = body.width - i * part;
      out.push({
        ...body,
        ats: [at],
        // The outer slices run past the edges so no overhang is lost, and neighbours overlap
        // by a hair so no gap shows between them.
        slice: [i === letters.length - 1 ? -EM : right - part, i === 0 ? body.width + EM : right + EM / 150],
      });
    });
  } else {
    bodies.forEach((body, i) => out.push({ ...body, ats: [letters[Math.min(i, letters.length - 1)] ?? marks[0] ?? 0] }));
  }

  signs.forEach((sign, i) => {
    // Shadda with a vowel is often one glyph for two marks. A sign with no mark of its own
    // (the small shadda some fonts add to الله) belongs to its letter.
    const last = i === signs.length - 1;
    const own = last ? marks.slice(i) : marks.slice(i, i + 1);
    out.push({ ...sign, ats: own.length ? own : [letters[letters.length - 1] ?? 0] });
  });
  return out;
}
