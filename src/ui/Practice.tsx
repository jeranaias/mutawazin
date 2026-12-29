/** Where the typing happens: how it's going, the line, one thing worth knowing, and the keyboard. */
import type { CSSProperties } from "preact";
import { charAt } from "../layouts";
import type { Stroke } from "../types";
import { Board, show } from "./Board";
import { Icon } from "./icons";
import { LineView } from "./LineView";
import { release } from "./parts";
import {
  aim, away, challenged, choose, days, detour, done, hint, isNew, kept, lang, last, layout, lesson, line, naskh, news, next, onward, prompt, saved, score,
  setHarakat, speedOf, step, tick, touch,
} from "./state";
import { num, percent, t, whole } from "./strings";

export function Practice() {
  tick.value;
  return (
    <main class={`practice ${done.value ? "done" : ""}`}>
      <h1 class="unseen">{t().title}</h1>
      <div class="top">
        <Subject />
        <Stats />
      </div>
      <div class="sheet" onClick={() => done.value && onward()}>
        {naskh.value === "ready" && <LineView line={line.value} tick={tick.value} label={prompt.value.text} />}
        {naskh.value === "failed" && <PlainLine />}
        {done.value && news.value.length > 0 && <Burst />}
      </div>
      <Caption />
      {(saved.value.keyboard || touch) && <Board />}
    </main>
  );
}

/** A new level or an achievement throws a handful of the diamonds that dot Arabic letters. */
const Burst = () => (
  <span class="burst" aria-hidden="true">
    {Array.from({ length: 24 }, (_, i) => <i key={i} style={{ "--turn": `${i * 15}deg`, "--far": `${-90 - ((i * 53) % 130)}px` } as CSSProperties} />)}
  </span>
);

/** What is being practiced, with a way back to where it was chosen. */
function Subject() {
  const s = t();
  const { mode, topic, harakat } = saved.value;
  const [from, name, letters] =
    detour.value === "daily" ? ["home", s.daily]
    : detour.value === "weak" ? ["progress", s.weak, aim.value]
    : lesson.value ? ["lessons", s.lesson(num(step.value + 1)), layout.value.steps[step.value]]
    : ["library", mode === "words" ? s.words : mode === "sentences" ? s[topic] : s.yours];
  return (
    <div class="subject">
      <a href={`#${from}`} onClick={release}><Icon name="back" />{name}</a>
      {letters && <span class="letters" lang="ar" dir="rtl">{(letters as string[]).map(show).join(" ")}</span>}
      {!lesson.value && detour.value !== "weak" && (
        <label class="switch"><input type="checkbox" role="switch" checked={harakat} onChange={(e) => { setHarakat(e.currentTarget.checked); e.currentTarget.blur(); }} />{s.harakat}</label>
      )}
    </div>
  );
}

function Stats() {
  const s = t();
  const { wpm, accuracy, slips, part } = score.value;
  const started = line.value.pos >= 3;
  return (
    <>
      <dl class="stats">
        <div><dt>{s.speed}</dt><dd>{started ? whole(wpm) : "–"}</dd></div>
        <div><dt>{s.accuracy}</dt><dd>{started ? percent(accuracy) : "–"}</dd></div>
        <div class={slips ? "some" : ""}><dt>{s.slips}</dt><dd>{num(slips)}</dd></div>
      </dl>
      <span class="track" style={{ "--part": part } as CSSProperties} />
    </>
  );
}

/** Without HarfBuzz the browser can still draw the line, just not color each letter. */
function PlainLine() {
  const { text } = line.value;
  const at = next.value?.at ?? text.length;
  return <p class="plain-line" lang="ar" dir="rtl"><span>{text.slice(0, at)}</span>{text.slice(at)}</p>;
}

/** One place under the line says the one thing worth knowing now. */
function Caption() {
  const s = t();
  const target = next.value;
  const english = lang.value === "en";
  if (away.value && !touch) return <div class="caption"><p>{s.away}</p></div>;
  if (isNew.value) return <div class="caption"><p>{touch ? s.startTouch : s.start}</p>{!touch && <p class="small">{s.notInstalled}</p>}</div>;
  if (done.value && last.value) {
    const { xp, record, fresh, complete } = last.value;
    const [today, before] = days.value.slice(-2).reverse().map(speedOf);
    return (
      <div class="caption" aria-live="polite">
        <p>
          <b class="xp">{s.gained(xp)}</b>{" "}
          {fresh.length ? <>{s.fresh} <span lang="ar" class="letters">{fresh.map(show).join(" ")}</span></>
            : !kept.value ? s.unsaved
            : detour.value === "daily" && challenged.value ? s.dailyDone
            : complete ? <>{s.complete} <button class="link" onClick={(e) => { release(e); choose({ mode: "sentences" }); }}>{s.onward}</button></>
            : record ? s.record
            : before ? s.compare(whole(today!), whole(before))
            : null}
        </p>
        <p class="small">{touch ? s.goOnTouch : s.goOn}</p>
      </div>
    );
  }
  const word = target && prompt.value.words.find((w) => target.at >= w.at && target.at < w.at + w.len);
  const { translation } = prompt.value;
  const mine = saved.value.mode === "own" && !detour.value;
  return (
    <div class="caption">
      {(english || mine) && translation ? <p>{translation}</p>
        : english && word?.g ? <p><span lang="ar" dir="rtl" class="word">{word.w}</span> {word.g}</p>
        : hint.value && !touch && target && target.char !== " " && <Finger {...target.stroke} />}
    </div>
  );
}

function Finger(stroke: Stroke) {
  const typed = charAt(layout.value, stroke.code, stroke.shift, stroke.altgr)!;
  return <p><span lang="ar" class="word">{show(typed)}</span> {t().finger(stroke)}</p>;
}
