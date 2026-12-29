/**
 * The keyboard: a whole one, with every key where a real keyboard has it. It is lit from below, saffron under the left
 * hand and turquoise under the right. A phone has no room for that and gets only the keys it needs, as wide as they fit.
 */
import type { CSSProperties } from "preact";
import { strength } from "../engine/memory";
import { charAt, fingerFor, HOME, layoutList, strokeFor } from "../layouts";
import type { Layout, LayoutId } from "../types";
import { done, flash, held, hint, lang, layout, lesson, met, next, progress, setLayout, tick, touch, type } from "./state";
import { t } from "./strings";

const mac = /Mac/.test(navigator.platform);

interface Spot { code: string; width: number }

/** A US keyboard, row by row. The number is a key's width, for those wider than a letter. Every row adds up to 15. */
const ROWS: Spot[][] = [
  "Backquote Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal Backspace:2",
  "Tab:1.5 KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight Backslash:1.5",
  "CapsLock:1.75 KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote Enter:2.25",
  "ShiftLeft:2.25 KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash ShiftRight:2.75",
  mac
    ? "ControlLeft:1.5 AltLeft:1.25 MetaLeft:1.5 Space:6.5 MetaRight:1.5 AltRight:1.25 ControlRight:1.5"
    : "ControlLeft:1.25 MetaLeft:1.25 AltLeft:1.25 Space:6.25 AltRight:1.25 MetaRight:1.25 ContextMenu:1.25 ControlRight:1.25",
].map((row) => row.split(" ").map((key) => ({ code: key.split(":")[0]!, width: Number(key.split(":")[1] ?? 1) })));

const LATIN: Record<string, string> = {
  Backquote: "`", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Backslash: "\\",
  Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/",
  CapsLock: "Caps", ShiftLeft: "Shift", ShiftRight: "Shift", ContextMenu: "Menu",
  ...(mac
    ? { ControlLeft: "⌃", ControlRight: "⌃", AltLeft: "⌥", AltRight: "⌥", MetaLeft: "⌘", MetaRight: "⌘" }
    : { ControlLeft: "Ctrl", ControlRight: "Ctrl", AltLeft: "Alt", AltRight: "AltGr", MetaLeft: "Win", MetaRight: "Win" }),
};
export const latin = (code: string) => LATIN[code] ?? code.replace(/^(Key|Digit)/, "");

/** A mark needs something to sit on. */
export const show = (c: string) => (/^\p{M}/u.test(c) ? `\u25CC${c}` : c);

/** The keys a phone shows: those the lessons use, and any others the current line needs. */
function needed(l: Layout): Set<string> {
  const codes = new Set([...l.steps.flat(), ...met.value].flatMap((c) => strokeFor(l, c)?.code ?? []));
  for (const [code, key] of Object.entries(l.keys)) if (key.base.length > 1) codes.add(code); // the lam-alef key
  return codes;
}

export function Board() {
  tick.value;
  const l = layout.value;
  const wanted = needed(l);
  const shift = [...met.value].some((c) => strokeFor(l, c)?.shift);
  const cols = Math.max(...ROWS.map((row) => row.filter((k) => wanted.has(k.code)).length));
  return (
    <section class="board" dir="ltr" aria-label={t().layout}>
      <div class="about">
        <label class="pick">
          <select aria-label={t().layout} value={l.id} onChange={(e) => setLayout(e.currentTarget.value as LayoutId)}>
            {layoutList.map((x) => <option key={x.id} value={x.id}>{x.name[lang.value]}</option>)}
          </select>
        </label>
        <a href="#why">{t().why}</a>
      </div>
      <div class="case" style={{ "--cols": cols } as CSSProperties}>
        {ROWS.map((row, y) => (
          <div key={y} class="keys">
            {row.map((k) =>
              k.code === "Space" ? <Space key={k.code} {...k} />
              : k.code.startsWith("Shift") ? <Shift key={k.code} {...k} spare={!shift} />
              : fingerFor(k.code) ? <Key key={k.code} {...k} spare={!wanted.has(k.code)} />
              : <Edge key={k.code} {...k} />)}
          </div>
        ))}
      </div>
    </section>
  );
}

/** The character to point out on the keyboard, if any. */
const cued = () => (hint.value ? next.value : null);
/** Hands press Shift and the letter together, so both are pointed out. Taps come one after the other. */
const inTurn = (shiftKey: boolean) => !touch || !next.value?.stroke.shift || held.value !== shiftKey;
const wide = (width: number) => ({ "--w": width }) as CSSProperties;

function Key({ code, width, spare }: Spot & { spare: boolean }) {
  const l = layout.value;
  const target = cued();
  const isNext = target?.stroke.code === code && inTurn(false);
  // Outline the key where the finger to use is resting.
  const isRest = !!target && !isNext && !touch && HOME[target.stroke.hand][target.stroke.finger] === code;
  const char = charAt(l, code, held.value || (isNext && target.stroke.shift), isNext && target.stroke.altgr) ?? "";
  const known = isNext || (!!char && [...char].every((c) => met.value.has(c)));
  const hit = flash.value?.code === code ? flash.value : null;
  // In lessons, a letter gets stronger on the key as it gets stronger in the fingers.
  const ink = lesson.value && !isNext ? 0.6 + 0.4 * strength(progress.value.memory[char]) : 1;
  return (
    <button
      class={`key ${fingerFor(code)!.hand} ${isNext ? "next" : isRest ? "rest" : ""} ${known ? "" : "locked"} ${spare ? "spare" : ""} ${code === "KeyF" || code === "KeyJ" ? "bump" : ""}`}
      style={wide(width)}
      tabIndex={-1}
      onPointerDown={(e) => tap(e, code)}
      aria-label={`${char} (${latin(code)})`}
    >
      <span key={hit?.n} class={`face ${hit ? (hit.ok ? "hit" : "miss") : ""}`}>
        <b lang="ar" style={known ? { opacity: ink } : undefined}>{show(char)}</b>
        <i>{latin(code)}</i>
      </span>
    </button>
  );
}

const side = (code: string) => (/^(Tab|Caps)|Left$/.test(code) ? "L" : "R");

/** Shift belongs to the hand that isn't typing the letter. */
function Shift({ code, width, spare }: Spot & { spare: boolean }) {
  const target = cued();
  const isNext = target?.stroke.shift && target.stroke.hand !== side(code) && inTurn(true);
  return (
    <button
      class={`key edge shift ${side(code)} ${isNext ? "next" : ""} ${held.value ? "held" : ""} ${spare ? "spare" : ""}`}
      style={wide(width)}
      tabIndex={-1}
      onPointerDown={(e) => { e.preventDefault(); held.value = !held.value; }}
    >
      <span class="face">{latin(code)}</span>
    </button>
  );
}

function Space({ code, width }: Spot) {
  return (
    <button class={`key space ${done.value || cued()?.char === " " ? "next" : ""}`} style={wide(width)} tabIndex={-1} onPointerDown={(e) => tap(e, code)} aria-label={t().space}>
      <span class="face" />
    </button>
  );
}

/** The keys round the outside, which type nothing. AltGr lights up for the few letters that need it. */
function Edge({ code, width }: Spot) {
  const isNext = code === "AltRight" && cued()?.stroke.altgr;
  return <span class={`key edge spare ${side(code)} ${isNext ? "next" : ""}`} style={wide(width)} aria-hidden="true"><span class="face">{latin(code)}</span></span>;
}

/** Fingers and mice can type on the drawing too: on a phone, that is the whole app. */
function tap(e: PointerEvent, code: string) {
  e.preventDefault();
  const stroke = next.value?.stroke;
  type({ code, key: "", shift: held.value, altgr: !!stroke?.altgr && stroke.code === code, time: performance.now() });
  held.value = false;
}
