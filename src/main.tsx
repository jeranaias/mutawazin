import { render } from "preact";
import { loadNaskh } from "./shape/naskh";
import "./style.css";
import { App } from "./ui/App";
import { trail } from "./ui/trail";
import { away, deal, held, naskh, next, page, type, typing } from "./ui/state";

deal();
render(<App />, document.getElementById("app")!);
/** The pages set their Arabic in the practice typeface too, and the few signs the other one lacks. From the style sheet, Safari downloaded it twice more. */
const share = (file: ArrayBuffer) => document.fonts.add(new FontFace("Mutawazin Naskh", file, { unicodeRange: "U+060C-06AF, U+25CC" }));
loadNaskh("./fonts/naskh.ttf", share).then(
  () => (naskh.value = "ready"),
  () => (naskh.value = "failed"),
).then(() => {
  // Afterwards, so that its downloads don't hold up the first line.
  if (import.meta.env.PROD) navigator.serviceWorker?.register("./sw.js").catch(() => {});
});

addEventListener("keydown", (e) => {
  held.value = e.shiftKey;
  away.value = false;
  // A US keyboard has no AltGr, only Alt, so take that too when the next character needs it.
  const altgr = e.getModifierState("AltGraph") || (e.altKey && !!next.value?.stroke.altgr);
  // Leave shortcuts, form fields and the other pages alone.
  if (page.value !== "practice" || ((e.ctrlKey || e.metaKey || e.altKey) && !altgr)) return;
  const at = e.target as HTMLElement;
  if (at.closest("textarea, input")) return;
  if (/^(Space|Enter)$/.test(e.code) && at.closest("button, a, select")) return;
  if (!/^(Key|Digit|Space|Enter|Back(quote|slash)|Minus|Equal|Bracket|Semicolon|Quote|Comma|Period|Slash|Intl|Unidentified|$)/.test(e.code)) return;
  e.preventDefault(); // held keys too: Firefox would open its search box
  if (e.repeat) return;
  if (at !== document.body) at.blur();
  type({ code: e.code, key: e.key, shift: e.shiftKey, altgr, time: e.timeStamp });
});
addEventListener("keyup", (e) => (held.value = e.shiftKey));
addEventListener("blur", () => ([held.value, away.value] = [false, true]));
addEventListener("focus", () => (away.value = false));
addEventListener("pointerdown", () => (away.value = false));
addEventListener("pointermove", (e) => {
  typing.value = false;
  trail(e);
});
addEventListener("focusin", () => (typing.value = false));
