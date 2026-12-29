/** Why the letters are where they are, and how to use the layout everywhere. */
import type { CSSProperties } from "preact";
import measurements from "../data/measurements.json";
import { startLine } from "../engine/line";
import { layoutById, strokeFor } from "../layouts";
import { latin, show } from "./Board";
import { Icon } from "./icons";
import { LineView } from "./LineView";
import { Split } from "./parts";
import { naskh, resume } from "./state";
import { num, t, whole } from "./strings";

const { mutawazin: ours, arabic101: usual, mac } = measurements.layouts;
const { second } = measurements;
const { mutawazin: vowelled, arabic101: usualVowelled } = second.vowelled;
/** How much smaller a is than b, in percent. */
const less = (a: number, b: number) => num(Math.round(100 * (1 - a / b)));

/** Where the layout comes from. */
const ORIGINAL = "https://github.com/orchard0/Mutawazin-Arabic-keyboard";

const VOWELS = [["\u064F", "\u064C"], ["\u064E", "\u064B"], ["\u0650", "\u064D"]];

/** The name as it looks once typed: three letters for each hand. */
const NAME = "\u0645\u062A\u0648\u0627\u0632\u0646";
const layout = layoutById("mutawazin");
const name = { ...startLine(NAME, layout), pos: NAME.length };

export function Why() {
  const s = t();
  return (
    <main class="page why">
      <h1 class="glow">{s.whyTitle}</h1>
      <p class="lead">{s.whyLead(whole(usual.left), whole(usual.right), whole(ours.left))}</p>
      <p class="by">{s.designed} <a href={ORIGINAL} dir="ltr">Abd al-Rahman Latif (@orchard0)</a></p>
      <div class="card bands">
        <b>{s.standard}</b><Split id="arabic101" />
        <b>{s.name}</b><Split id="mutawazin" />
      </div>
      <div class="figures">
        <p class="card"><b class="glow">{less(ours.travel, usual.travel)}{s.percent}</b>{s.travel}</p>
        <p class="card"><b class="glow">{less(ours.repeats, usual.repeats)}{s.percent}</b>{s.repeats}</p>
        <p class="card"><b class="glow">{whole(ours.resting)}</b>{s.resting(whole(usual.resting))}</p>
      </div>
      <div class="pair">
        <figure class="card">
          {naskh.value === "ready" && <LineView line={name} tick={0} label={NAME} max={150} />}
          <figcaption>{s.nameNote}</figcaption>
        </figure>
        <section class="card vowels">
          <div>
            <h2>{s.vowelsTitle}</h2>
            <p>{s.vowelsLead}</p>
          </div>
          <div class="grid L" dir="ltr">
            {VOWELS.flatMap((row, y) => row.map((mark, x) => (
              <span key={mark} class="face" style={{ "--x": x, "--y": y } as CSSProperties}>
                <b lang="ar">{show(mark)}</b>
                <i>{latin(strokeFor(layout, mark)!.code)}</i>
              </span>
            )))}
          </div>
          <p class="soft">{s.vowelsHint}</p>
        </section>
      </div>
      <section class="use">
        <h2>{s.useTitle}</h2>
        <p>{s.useLead}</p>
        <ul>
          <li class="card"><a href="./downloads/mutawazin.klc" download="mutawazin.klc">{s.windows}</a>{s.windowsHow} <a href={`${ORIGINAL}/releases`}>{s.windowsReady}</a></li>
          <li class="card"><a href="./downloads/mutawazin-mac.zip" download="mutawazin-mac.zip">{s.mac}</a>{s.macHow}</li>
          <li class="card"><a href="./downloads/mutawazin.xkb" download="mutawazin.xkb">{s.linux}</a>{s.linuxHow}</li>
        </ul>
        <a href="./downloads/README.txt">{s.readme}</a>
      </section>
      <section class="method soft">
        <h2>{s.methodTitle}</h2>
        <p>{s.method(num(measurements.words), num(measurements.coverage))}</p>
        <p>{s.second(num(second.words), less(second.layouts.mutawazin.travel, second.layouts.arabic101.travel), less(second.layouts.mutawazin.repeats, second.layouts.arabic101.repeats))}</p>
        <p>{s.compared(whole(mac.left), whole(mac.right))} {s.same(num(ours.homeRow), num(usual.homeRow), num(ours.shift), num(usual.shift), num(ours.little), num(usual.little))}</p>
        <p>{s.vowelled(whole(vowelled.left), whole(usualVowelled.left), num(Math.round(100 * (vowelled.repeats / usualVowelled.repeats - 1))), less(vowelled.travel, usualVowelled.travel))}</p>
      </section>
      <button class="go" onClick={resume}>{s.back}<Icon name="arrow" /></button>
    </main>
  );
}
