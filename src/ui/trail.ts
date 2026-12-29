/** On the home page, Arabic letters follow the mouse and fade, each in the color of the hand that types it. */
import { strokeFor } from "../layouts";
import { layout, page } from "./state";

const LETTERS = "قولامنتبيسرفعخح";
/** Pixels between one letter and the next. */
const APART = 26;
const still = matchMedia("(prefers-reduced-motion: reduce)");

let count = 0;
let x = 0;
let y = 0;

export function trail(e: PointerEvent): void {
  if (page.value !== "home" || e.pointerType !== "mouse" || still.matches || Math.hypot(e.clientX - x, e.clientY - y) < APART) return;
  [x, y] = [e.clientX, e.clientY];
  const char = LETTERS[count++ % LETTERS.length]!;
  const letter = document.createElement("span");
  letter.className = `trail ${strokeFor(layout.value, char)!.hand}`;
  letter.ariaHidden = "true";
  letter.textContent = char;
  letter.style.translate = `${x}px ${y}px`;
  letter.onanimationend = () => letter.remove();
  document.body.append(letter);
}
