/** A greeting, how far you've come, and the one thing to do next. */
import { levelAt, titleAt } from "../engine/rewards";
import { strip } from "../engine/line";
import { Icon } from "./icons";
import { LayoutChoice, Ring } from "./parts";
import { best, challenge, challenged, days, lang, resume, saved, start, startStep, totals, usual } from "./state";
import { num, percent, t, whole } from "./strings";

export function Home() {
  return saved.value.days.length ? <Overview /> : <Welcome />;
}

/** The first visit: say what this is, and let the learner pick a layout. */
function Welcome() {
  const s = t();
  return (
    <main class="page welcome">
      <h1 class="glow">{s.welcome}</h1>
      <p class="lead">{s.welcomeLead}</p>
      <h2 class="label">{s.pickLayout}</h2>
      <LayoutChoice ids={["mutawazin", usual]} />
      <button class="go" onClick={() => startStep(0)}>{s.firstLesson}<Icon name="arrow" /></button>
      <a href="#why">{s.why}</a>
    </main>
  );
}

function Overview() {
  const s = t();
  const { xp, streak } = totals.value;
  const { level, into, span } = levelAt(xp);
  const lately = days.value.slice(-7);
  const accuracy = lately.reduce((n, d) => n + d.hits, 0) / lately.reduce((n, d) => n + d.presses, 0);
  return (
    <main class="page home">
      <h1 class="glow">{s.welcomeBack}</h1>
      <div class="hero">
        <p class="card stat"><b class="glow">{best.value ? whole(best.value) : "–"}<small> {s.wpm}</small></b><span class="label">{s.bestSpeed}</span></p>
        <Ring level={level} part={into / span}>
          <span>{s.titles[titleAt(level)]}</span>
          <small>{num(into)} / {num(span)} {s.xp}</small>
        </Ring>
        <p class="card stat"><b class="glow">{accuracy ? percent(accuracy) : "–"}</b><span class="label">{s.accuracy}</span></p>
      </div>
      {streak > 1 && <p class="pill streak"><Icon name="flame" />{s.streak(streak)}</p>}
      <button class="go" onClick={resume}>{s.practice}<Icon name="arrow" /></button>
      <Daily />
    </main>
  );
}

function Daily() {
  const s = t();
  const { t: text, g } = challenge.value;
  return (
    <button class="card daily" onClick={() => start({}, "daily")}>
      <span class="label">{s.daily}</span>
      <span class="verse" lang="ar" dir="rtl">{saved.value.harakat ? text : strip(text)}</span>
      {challenged.value ? <span class="soft"><Icon name="check" />{s.dailyDone}</span> : lang.value === "en" && <span class="soft">{g}</span>}
    </button>
  );
}
