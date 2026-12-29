/** How practice adds up: the figures, the days, what needs work, and what's been achieved. */
import { useSignal } from "@preact/signals";
import type { CSSProperties } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { strength } from "../engine/memory";
import { GOALS, GROUPS, type Goal, type Group } from "../engine/rewards";
import { strokeFor } from "../layouts";
import type { Hand } from "../types";
import { latin, show } from "./Board";
import { Icon } from "./icons";
import { Meter } from "./parts";
import { Pills } from "./Settings";
import { best, days, lang, layout, progress, saved, speedOf, start, today, totals, weak } from "./state";
import { num, percent, t, whole } from "./strings";

const RANGES = ["7", "30", "90", "all"] as const;

export function Progress() {
  const s = t();
  const all = totals.value;
  const within = (range: (typeof RANGES)[number]) =>
    days.value.filter((d) => range === "all" || Date.parse(d.day) > Date.parse(today.value) - Number(range) * 86_400_000);
  // A month to begin with, or longer when the last month has nothing to show.
  const range = useSignal(RANGES.slice(1).find((r) => within(r).length > 1) ?? "30");
  if (!saved.value.days.length) {
    return <main class="page"><h1 class="glow">{s.progress}</h1><p class="lead">{s.empty}</p></main>;
  }
  const points = within(range.value).map((d) => ({ day: d.day, wpm: speedOf(d), accuracy: d.hits / d.presses }));
  return (
    <main class="page progress">
      <h1 class="glow">{s.progress}</h1>
      <div class="figures">
        <p class="card stat"><b>{best.value ? whole(best.value) : "–"}<small> {s.wpm}</small></b><span class="label">{s.bestSpeed}</span></p>
        <p class="card stat"><b>{num(all.words)}</b><span class="label">{s.wordsTyped}</span></p>
        <p class="card stat"><b>{s.minutes(all.minutes)}</b><span class="label">{s.time}</span></p>
        <p class="card stat"><b>{num(all.longest)}</b><span class="label">{s.longest}</span></p>
      </div>
      <section class="card">
        <Pills name="range" label={s.period} value={range.value} all={Object.fromEntries(RANGES.map((r) => [r, s.ranges[r]])) as Record<(typeof RANGES)[number], string>} set={(r) => (range.value = r)} />
        {points.length > 1 ? <Charts points={points} /> : <p class="soft">{days.value.length > 1 ? s.quiet : s.noChart}</p>}
      </section>
      <div class="pair">
        <Weak />
        <Hands />
      </div>
      <Achievements />
    </main>
  );
}

interface Point { day: string; wpm: number; accuracy: number }

const date = (day: string) => new Date(`${day}T00:00`).toLocaleDateString(lang.value === "ar" ? "ar-EG" : "en", { month: "short", day: "numeric" });
/** The next round number up, so that the axis has whole steps. */
const roundUp = (n: number) => [10, 20, 30, 40, 50, 60, 80, 100, 120, 160, 200].find((x) => x >= n) ?? Math.ceil(n / 100) * 100;

const LEFT = 40;
const RIGHT = 52;

/** Speed above accuracy, over the same days. They have different scales, so each has its own. */
function Charts({ points }: { points: Point[] }) {
  const s = t();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const at = useSignal<number | null>(null);
  useLayoutEffect(() => {
    const measure = () => setWidth(box.current!.clientWidth);
    measure(); // now, so that the drawing doesn't change the height of what is being watched
    const observer = new ResizeObserver(measure);
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  const from = Date.parse(points[0]!.day);
  const span = Date.parse(points.at(-1)!.day) - from;
  const xs = points.map((p) => LEFT + ((width - LEFT - RIGHT) * (Date.parse(p.day) - from)) / span);
  const top = roundUp(Math.max(...points.map((p) => p.wpm)));
  const low = Math.min(0.8, Math.floor(10 * Math.min(...points.map((p) => p.accuracy))) / 10);
  const panels = [
    { name: s.chartSpeed, kind: "speed", y: 30, height: 170, low: 0, high: top, ticks: [0, top / 2, top], write: whole, values: points.map((p) => p.wpm) },
    { name: s.chartAccuracy, kind: "accuracy", y: 250, height: 70, low, high: 1, ticks: [low, 1], write: percent, values: points.map((p) => p.accuracy) },
  ];
  const picked = at.value === null ? null : points[at.value];
  const nearest = (e: PointerEvent) => {
    const x = e.clientX - box.current!.getBoundingClientRect().left;
    at.value = xs.reduce((best, here, i) => (Math.abs(here - x) < Math.abs(xs[best]! - x) ? i : best), 0);
  };
  return (
    <div class="charts" ref={box} dir="ltr" onPointerMove={nearest} onPointerDown={nearest} onPointerLeave={() => (at.value = null)}>
      {width > 0 && (
        <svg width={width} height={350} aria-hidden="true">
          {panels.map(({ name, kind, y, height, low, high, ticks, write, values }) => {
            const place = (v: number) => y + height * (1 - (v - low) / (high - low));
            const line = values.map((v, i) => `${i ? "L" : "M"}${xs[i]} ${place(v)}`).join("");
            const dots = at.value !== null ? [at.value] : values.length <= 31 ? values.map((_, i) => i) : [values.length - 1];
            return (
              <g key={kind} class={kind}>
                <text class="name" x={0} y={y - 14}>{name}</text>
                {ticks.map((v) => (
                  <g key={v}>
                    <path class="rule" d={`M${LEFT} ${place(v)}H${width - RIGHT}`} />
                    <text x={LEFT - 8} y={place(v) + 4} text-anchor="end">{write(v)}</text>
                  </g>
                ))}
                <path class="wash" d={`${line}L${xs.at(-1)} ${y + height}L${xs[0]} ${y + height}Z`} />
                <path class="trace" d={line} />
                {dots.map((i) => <circle key={i} cx={xs[i]} cy={place(values[i]!)} r={4} />)}
                {at.value === null && <text class="end" x={xs.at(-1)! + 10} y={place(values.at(-1)!) + 5}>{write(values.at(-1)!)}</text>}
              </g>
            );
          })}
          {at.value !== null && <path class="cross" d={`M${xs[at.value]} 30V320`} />}
          <text x={LEFT} y={344}>{date(points[0]!.day)}</text>
          <text x={width - RIGHT} y={344} text-anchor="end">{date(points.at(-1)!.day)}</text>
        </svg>
      )}
      {picked && (
        <p class="tip" dir={lang.value === "ar" ? "rtl" : "ltr"} style={{ left: `${Math.min(width - 90, Math.max(90, xs[at.value!]!))}px` }}>
          {date(picked.day)}<br /><b>{whole(picked.wpm)}</b> {s.wpm}<br /><b>{percent(picked.accuracy)}</b> {s.accuracy}
        </p>
      )}
      <table class="unseen">
        <tr><th>{s.day}</th><th>{s.chartSpeed}</th><th>{s.accuracy}</th></tr>
        {points.map((p) => <tr key={p.day}><td>{date(p.day)}</td><td>{whole(p.wpm)}</td><td>{percent(p.accuracy)}</td></tr>)}
      </table>
    </div>
  );
}

function Weak() {
  const s = t();
  const { memory } = progress.value;
  return (
    <section class="card weak">
      <h2>{s.weak}</h2>
      {weak.value.length ? (
        <>
          <ul>
            {weak.value.map((c) => (
              <li key={c}>
                <b lang="ar">{show(c)}</b>
                <i dir="ltr">{latin(strokeFor(layout.value, c)!.code)}</i>
                <Meter part={strength(memory[c])} />
                <span class="soft">{s.right(percent(memory[c]!.acc))}</span>
              </li>
            ))}
          </ul>
          <button class="go small" onClick={() => start({}, "weak")}>{s.weakGo}<Icon name="arrow" /></button>
        </>
      ) : <p class="soft">{s.weakNone}</p>}
    </section>
  );
}

/** How the hands compare: time a key, and how often it's the right one. */
function Hands() {
  const s = t();
  const { memory } = progress.value;
  const [left, right] = (["L", "R"] as Hand[]).map((hand) => {
    const mine = Object.entries(memory).filter(([c, r]) => c !== " " && r.ms && strokeFor(layout.value, c)?.hand === hand).map(([, r]) => r);
    const hits = mine.reduce((n, r) => n + r.hits, 0);
    const mean = (of: "ms" | "acc") => mine.reduce((n, r) => n + r[of] * r.hits, 0) / hits;
    return { hits, ms: mean("ms"), acc: mean("acc") };
  }) as [{ hits: number; ms: number; acc: number }, { hits: number; ms: number; acc: number }];
  const enough = left.hits >= 50 && right.hits >= 50;
  // Keys a minute, side by side: the seam sits in the middle when the hands are equally fast.
  const share = (100 * right.ms) / (left.ms + right.ms);
  const gap = Math.max(left.ms, right.ms) / Math.min(left.ms, right.ms) - 1;
  return (
    <section class="card hands">
      <h2>{s.hands}</h2>
      {enough ? (
        <>
          <div class="scale" dir="ltr" style={{ "--seam": `${share}%` } as CSSProperties} />
          <dl dir="ltr">
            {([[s.leftHand, left], [s.rightHand, right]] as const).map(([name, h]) => (
              <div key={name}><dt>{name}</dt><dd>{whole(60_000 / h.ms / 5)} <small>{s.wpm}</small></dd><dd class="soft">{s.right(percent(h.acc))}</dd></div>
            ))}
          </dl>
          <p class="soft">{gap < 0.07 ? s.handsEven : s.handsApart(left.ms > right.ms ? "L" : "R", percent(gap))}</p>
        </>
      ) : <p class="soft">{s.handsSoon}</p>}
    </section>
  );
}

/** Each group shows the next one to win, and the names of those already won. */
function Achievements() {
  const s = t();
  const all = totals.value;
  const { won } = saved.value;
  const count = (goals: Goal[]) => s.achieved(num(goals.filter((g) => won[g.id]).length), num(goals.length));
  return (
    <section>
      <h2>{s.achievements} <span class="soft">{count(GOALS)}</span></h2>
      <div class="goals">
        {(Object.entries(GROUPS) as [Group, Goal[]][]).map(([group, goals]) => {
          const next = goals.find((g) => !won[g.id]);
          return (
            <div key={group} class="card goal">
              <span class="label">{s.groups[group]}</span>
              <span class="pips" role="img" aria-label={count(goals)}>{goals.map((g) => <i key={g.id} class={won[g.id] ? "won" : ""} />)}</span>
              {next && (
                <>
                  <b>{s.goals[next.id]}</b>
                  <span class="xp">{s.gained(next.xp)}</span>
                  <span class="soft">{s.how[next.of](next.at)}</span>
                  <Meter part={all[next.of] / next.at} />
                </>
              )}
              {goals.filter((g) => won[g.id]).map((g) => <span key={g.id} class="had"><Icon name="check" />{s.goals[g.id]}</span>)}
            </div>
          );
        })}
      </div>
    </section>
  );
}