/** Everything the screen needs to know, and the few things that change it. */
import { batch, computed, effect, signal } from "@preact/signals";
import sentences from "../content/sentences.json";
import words from "../content/words.json";
import { fromSentence, isLearned, known, nextPrompt, ready, splitOwn, withMarks, type Progress, type Prompt } from "../engine/course";
import { press, result, startLine, type Line } from "../engine/line";
import { note, strength, weakest } from "../engine/memory";
import { levelAt, tally, won, type GoalId } from "../engine/rewards";
import { addDay, dateOf, KEY, load, read, save, type Saved } from "../engine/store";
import { fingerFor, layoutById } from "../layouts";
import type { LayoutId, Press, Sentence, Word } from "../types";
import { play, rain } from "./sound";

export const bank = { words: words as Word[], sentences: sentences as Sentence[] };

export const saved = signal<Saved>(load());
export const lang = computed(() => saved.value.lang ?? (navigator.language.startsWith("ar") ? "ar" : "en"));
export const layout = computed(() => layoutById(saved.value.layout));
export const progress = computed<Progress>(() => saved.value.progress[layout.value.id] ?? { step: 0, memory: {} });

/** The layout this machine would normally have. */
export const usual: LayoutId = /Mac|iP/.test(navigator.platform) ? "mac" : "arabic101";
/** Fingers on glass rest on no keys, and tap Shift before the letter. */
export const touch = matchMedia("(pointer: coarse)").matches;

const PAGES = ["home", "lessons", "library", "progress", "settings", "practice", "why"] as const;
export type Page = (typeof PAGES)[number];
const here = (): Page => PAGES.find((p) => location.hash === `#${p}`) ?? "home";
export const page = signal<Page>(here());
export const go = (to: Page) => void (location.hash = to);
addEventListener("hashchange", () => {
  page.value = here();
  today.value = dateOf();
  scrollTo(0, 0);
});

/** Today's date. The page may stay open past midnight. */
export const today = signal(dateOf());
setInterval(() => (today.value = dateOf()), 20_000);

/** Something other than the usual practice, until the learner chooses again: today's challenge, weak letters, or an old lesson. */
export const detour = signal<"daily" | "weak" | "review" | null>(null);
/** The letters a line of weak letters was made for. They get better while it is typed. */
export const aim = signal<string[]>([]);
const reviewed = signal(0);
/** The lesson being taught, or gone over again. */
export const step = computed(() => (detour.value === "review" ? reviewed.value : progress.value.step));

export const prompt = signal<Prompt>({ text: "", marked: "", words: [], translation: null });
export const line = signal<Line>(startLine("", layout.value));

/** In lessons, only the letters met so far are in play. */
export const lesson = computed(() => detour.value === "review" || (saved.value.mode === "learn" && !detour.value));
/** Characters the learner has met. Outside lessons, that is every letter, and whatever else is in the line. */
export const met = computed(() => {
  const upTo = lesson.value ? step.value : layout.value.steps.length - 1;
  return new Set([...known(layout.value, upTo), ...line.value.targets.map((x) => x.char)]);
});

/** Bumped on every key, because the line and memory change in place. */
export const tick = signal(0);

/** What the finished line earned, and any characters it unlocked. */
export const last = signal<{ xp: number; record: boolean; fresh: string[]; complete: boolean } | null>(null);
/** Good news, shown for a few seconds: achievements, or a new level. */
export const news = signal<(GoalId | number)[]>([]);
/** Show which key comes next. See cue(). */
export const hint = signal(true);
export const flash = signal<{ code: string; ok: boolean; n: number } | null>(null);
export const held = signal(false);
export const typing = signal(false);
/** The typeface for the practice line: still loading, ready, or failed. */
export const naskh = signal<"loading" | "ready" | "failed">("loading");
/** Another window has the keyboard. */
export const away = signal(!document.hasFocus());

export const next = computed(() => (tick.value, line.value.targets[line.value.pos] ?? null));
export const isNew = computed(() => (tick.value, saved.value.days.length === 0 && line.value.pos === 0));
/** The line is typed. It stays up in its colors until the learner presses space. */
export const done = computed(() => (tick.value, line.value.pos > 0 && line.value.pos >= line.value.targets.length));
/** How the line is going. */
export const score = computed(() => {
  tick.value;
  const { pos, presses, targets } = line.value;
  return { ...result(line.value), slips: presses - pos, part: pos / targets.length };
});

/** Practice on this layout, day by day. */
export const days = computed(() => saved.value.days.filter((d) => d.layout === layout.value.id && d.ms > 0));
export const speedOf = (d: { hits: number; ms: number }) => d.hits / 5 / (d.ms / 60_000);
/** The fastest line on this layout, or 0. */
export const best = computed(() => Math.max(0, ...days.value.map((d) => d.best)));
/** All practice, added up. */
export const totals = computed(() => (tick.value, tally(saved.value, today.value)));
/** Letters that need work, weakest first. */
export const weak = computed(() => (tick.value, weakest(progress.value.memory, layout.value.steps.flat(), 5)));

/** The tab is in view. */
const shown = signal(!document.hidden);
document.addEventListener("visibilitychange", () => (shown.value = !document.hidden));
effect(() => rain(saved.value.rain && shown.value));

const own = computed(() => saved.value.texts.find((x) => x.id === saved.value.text));
const ownText = computed(() => own.value?.text ?? "");
const ownLines = computed(() => splitOwn(ownText.value, layout.value));

/** A saying for each day, the same for everybody. */
const sayings = bank.sentences.filter((s) => s.topic === "wisdom");
export const challenge = computed(() => sayings[(Date.parse(today.value) / 86_400_000) % sayings.length]!);
export const challenged = computed(() => saved.value.dailies.includes(today.value));
/** The day whose challenge is on the page, which can be finished after midnight. */
let dared = "";

let recent: string[] = [];

/** Choose a new line and put it on the page. */
export function deal(): void {
  const { mode, harakat, topic } = saved.value;
  const to = detour.value;
  if (to === "daily") dared = today.value = dateOf();
  if (to === "weak") aim.value = weak.value.slice(0, 3);
  const p = to === "daily" ? fromSentence(challenge.value, harakat) : nextPrompt(
    {
      layout: layout.value, mode: to === "review" ? "learn" : to ?? mode, weak: aim.value, progress: { ...progress.value, step: step.value },
      harakat, topic, own: ownLines.value, ownAt: own.value?.at ?? 0, recent,
    },
    bank,
  );
  recent = [...(p.translation ? [p.text] : p.words.map((w) => w.w)), ...recent].slice(0, 24);
  put(p);
}

function put(p: Prompt): void {
  batch(() => {
    prompt.value = p;
    line.value = startLine(p.text, layout.value);
    last.value = null;
    tick.value++;
    cue();
  });
}

let timer = 0;
/**
 * A new letter is shown on the keyboard at once. One the learner knows is shown only after a
 * slip or a pause, because finding it from memory is what makes it stick.
 */
function cue(slipped = false): void {
  clearTimeout(timer);
  const record = progress.value.memory[next.value?.char ?? " "];
  hint.value = slipped || done.value || strength(record) < 0.5;
  if (!hint.value) timer = window.setTimeout(() => (hint.value = true), Math.min(2500, Math.max(900, 2 * record!.ms)));
}

export function type(p: Press): void {
  if (done.value) {
    if (p.code === "Space" || p.code === "Enter" || p.key === " ") onward();
    return;
  }
  const r = press(line.value, p, layout.value);
  if (r.outcome === "ignored") return;
  const ok = r.outcome !== "slip";
  // One key can type two letters, as لا does on the standard layout, and it proves both.
  for (const c of ok ? r.typed! : r.target!.char) note(progress.value.memory, c, ok, r.latency);
  unsaved = true;
  batch(() => {
    flash.value = { code: p.code, ok, n: (flash.value?.n ?? 0) + 1 };
    typing.value = true;
    tick.value++;
    if (r.outcome === "done") finish();
    cue(!ok);
  });
  if (saved.value.sound) play(r.outcome === "done" ? "done" : ok ? "hit" : "slip", fingerFor(p.code)?.hand ?? "R");
}

/** On to the next line. The daily challenge is a single line, and after it the usual practice goes on. */
export function onward(): void {
  if (detour.value === "daily") detour.value = null;
  deal();
}

function finish(): void {
  today.value = dateOf();
  const l = line.value;
  const s = saved.value;
  const { wpm, ms } = result(l);
  const before = tally(s);
  const fastest = best.value;
  addDay(s, s.layout, { ms, wpm, hits: l.pos, presses: l.presses });
  if (detour.value === "daily" && !s.dailies.includes(dared)) s.dailies.push(dared);
  const p = progress.value;
  const { steps } = layout.value;
  const learned = lesson.value && !detour.value && ready(layout.value, p);
  const after = learned ? steps.findIndex((chars, i) => i > p.step && !chars.every((c) => isLearned(p.memory[c]))) : -1;
  const fresh = steps[after] ?? [];
  change({
    progress: { ...s.progress, [s.layout]: fresh.length ? { ...p, step: after } : p },
    texts: s.mode === "own" && !detour.value ? s.texts.map((x) => (x.id === s.text ? { ...x, at: x.at + 1 } : x)) : s.texts,
  });

  const goals = won(saved.value).filter((id) => !s.won[id]);
  if (goals.length) change({ won: { ...s.won, ...Object.fromEntries(goals.map((id) => [id, today.value])) } });
  const now = tally(saved.value);
  const level = levelAt(now.xp).level;
  tell([...(level > levelAt(before.xp).level ? [level] : []), ...goals]);
  last.value = { xp: now.xp - before.xp, record: fastest > 0 && best.value > fastest, fresh, complete: learned && !fresh.length };
  typing.value = false;
}

/** The oldest goes first, because a small screen shows one at a time. */
function tell(items: typeof news.value): void {
  const waiting = news.value.length > 0;
  news.value = [...news.value, ...items];
  if (waiting || !items.length) return;
  setTimeout(function next() {
    news.value = news.value.slice(1);
    if (news.value.length) setTimeout(next, 3000);
  }, 4000);
}

/** Keys typed since the last save. */
let unsaved = false;
/** The browser let the page save, the last time it tried. */
export const kept = signal(true);

/** Change what is remembered, and save it. */
export function change(part: Partial<Saved>): void {
  saved.value = { ...saved.value, progress: { ...saved.value.progress, [layout.value.id]: progress.value }, ...part };
  kept.value = save(saved.value);
  unsaved = false;
}

/** A change to what is being typed: apply it and start a new line. */
export function choose(part: Partial<Saved>, to: typeof detour.value = null): void {
  batch(() => {
    change(part);
    detour.value = to;
    recent = [];
    deal();
  });
}

/** Choose what to practice, and go there. */
export function start(part: Partial<Saved>, to: typeof detour.value = null): void {
  choose(part, to);
  go("practice");
}

/** Back to the usual practice, and to its line if one was left half typed. */
export const resume = () => (detour.value ? start({}) : go("practice"));

export const setLayout = (id: LayoutId) => choose({ layout: id });

/** Start a lesson. One learned before is only gone over again, so the learner keeps their place. */
export function startStep(to: number): void {
  const p = progress.value;
  if (to !== p.step && ready(layout.value, { ...p, step: to })) {
    reviewed.value = to;
    start({ mode: "learn" }, "review");
  } else start({ mode: "learn", progress: { ...saved.value.progress, [layout.value.id]: { ...p, step: to } } });
}

/** Vowel marks go on and off the same line, unless it is finished. Lessons and weak letters decide for themselves. */
export function setHarakat(harakat: boolean): void {
  change({ harakat });
  if (!lesson.value && detour.value !== "weak" && !done.value) put(withMarks(prompt.value, harakat));
}

/** Is there anything in this text to type? */
export const canType = (text: string) => splitOwn(text, layout.value).length > 0;

/** Add a text, or change one. It keeps its place unless the words are new. */
export function saveText(text: string, id = Math.max(0, ...saved.value.texts.map((x) => x.id)) + 1): void {
  const old = saved.value.texts.find((x) => x.id === id);
  const now = { id, text, at: old?.text === text ? old.at : 0 };
  start({ mode: "own", text: id, texts: old ? saved.value.texts.map((x) => (x.id === id ? now : x)) : [now, ...saved.value.texts] });
}
/** Returns what brings the text back. */
export function removeText(id: number): () => void {
  const { texts, text, mode } = saved.value;
  choose({ texts: texts.filter((x) => x.id !== id), mode: mode === "own" && text === id ? "learn" : mode });
  return () => choose({ texts, text, mode });
}

/** Forget all practice and pasted text, but not how the learner likes things. Returns what replace() needs to undo it. */
export function erase(): Saved {
  const before = saved.value;
  choose({ progress: {}, days: [], texts: [], dailies: [], won: {}, mode: "learn" });
  return before;
}
export const replace = (copy: Saved) => choose(copy);
/** Takes over a saved copy. Throws if the file isn't one. */
export const restore = (json: string) => replace(read(json));

// Leaving with a line half typed. An idle tab saves nothing, or it would undo what another has done since.
addEventListener("pagehide", () => unsaved && change({}));

/** Take over what another tab has saved. */
function refresh(): void {
  saved.value = load();
  unsaved = false;
  deal();
}
addEventListener("storage", (e) => e.key === KEY && refresh());
addEventListener("pageshow", (e) => e.persisted && refresh()); // the back button revives a page that missed the news
