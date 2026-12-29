/** Small pieces that several pages share. */
import type { ComponentChildren, CSSProperties } from "preact";
import measurements from "../data/measurements.json";
import { layoutById } from "../layouts";
import type { LayoutId } from "../types";
import { lang, saved, setLayout } from "./state";
import { num, t, whole } from "./strings";

/** After a mouse click, give the space bar back to typing. Keyboard users keep their place. */
export function release(e: MouseEvent) {
  if (e.detail > 0) (e.currentTarget as HTMLElement).blur();
}

/** How much of something there is, from 0 to 1. */
export const Meter = ({ part }: { part: number }) => <span class="meter" style={{ "--part": part } as CSSProperties} />;

/** How a layout shares the letters out between the hands. */
export function Split({ id }: { id: LayoutId }) {
  const { left, right } = measurements.layouts[id];
  return (
    <span class="split" dir="ltr" style={{ "--seam": `${left}%` } as CSSProperties}>
      <span><span class="unseen">{t().leftHand} </span>{whole(left)}</span>
      <span><span class="unseen">{t().rightHand} </span>{whole(right)}</span>
    </span>
  );
}

export function LayoutChoice({ ids }: { ids: LayoutId[] }) {
  return (
    <div class="choices" role="radiogroup" aria-label={t().layout}>
      {ids.map((id) => (
        <label key={id} class="card choice">
          <input type="radio" name="layout" class="unseen" checked={saved.value.layout === id} onChange={() => setLayout(id)} />
          <span><b>{layoutById(id).name[lang.value]}</b> {id === "mutawazin" && <span class="soft">{t().by}</span>}</span>
          <Split id={id} />
          <span class="soft">{id === "mutawazin" ? t().mutawazinIs : t().standardIs}</span>
        </label>
      ))}
    </div>
  );
}

/** A level as a ring. Each hand fills its own side from the bottom up, and they meet at the top. */
export function Ring({ level, part, children }: { level: number; part: number; children: ComponentChildren }) {
  return (
    <div class="ring">
      <svg viewBox="0 0 200 200" aria-hidden="true">
        {(["L", "R"] as const).map((hand) => (
          <g key={hand}>
            <linearGradient id={`ring${hand}`} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" class={hand} />
              <stop offset="1" class="both" />
            </linearGradient>
            <path class="track" d={`M100 190A90 90 0 0 ${hand === "L" ? 1 : 0} 100 10`} />
            <path
              class="fill"
              d={`M100 190A90 90 0 0 ${hand === "L" ? 1 : 0} 100 10`}
              pathLength="100"
              stroke={`url(#ring${hand})`}
              style={{ strokeDasharray: `${Math.max(0.5, 100 * part)} 200` }}
            />
          </g>
        ))}
      </svg>
      <b class="glow">{num(level)}</b>
      {children}
    </div>
  );
}
