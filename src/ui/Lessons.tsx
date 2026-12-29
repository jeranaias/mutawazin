/** Every letter, in the order the lessons bring them in. Any lesson can be started. */
import { isLearned } from "../engine/course";
import { isMark } from "../engine/line";
import { strength } from "../engine/memory";
import { show } from "./Board";
import { Icon } from "./icons";
import { Meter } from "./parts";
import { layout, progress, startStep } from "./state";
import { num, t } from "./strings";

export function Lessons() {
  const s = t();
  const { steps } = layout.value;
  const { step, memory } = progress.value;
  const known = (chars: string[]) => chars.every((c) => isLearned(memory[c]));
  const groups = [
    { name: s.letters, lessons: steps.map((_, i) => i).filter((i) => !steps[i]!.some(isMark)) },
    { name: s.marks, lessons: steps.map((_, i) => i).filter((i) => steps[i]!.some(isMark)) },
  ];
  return (
    <main class="page lessons">
      <h1 class="glow">{s.lessons}</h1>
      <p class="lead">{s.lessonsLead}</p>
      <div class="card upnext">
        <span class="label">{s.lessonOf(num(step + 1), num(steps.length))}</span>
        <b class="big" lang="ar" dir="rtl">{steps[step]!.map(show).join(" ")}</b>
        <button class="go small" onClick={() => startStep(step)}>{s.startLesson}<Icon name="arrow" /></button>
      </div>
      {groups.map(({ name, lessons }) => (
        <section key={name}>
          <h2>{name} <span class="soft">{s.learnedOf(num(lessons.filter((i) => known(steps[i]!)).length), num(lessons.length))}</span></h2>
          <div class="tiles">
            {lessons.map((i) => (
              <button key={i} class="card tile" aria-current={i === step ? "step" : undefined} aria-label={`${s.lesson(num(i + 1))}: ${steps[i]!.join(" ")}`} onClick={() => startStep(i)}>
                <span class="n">{known(steps[i]!) ? <Icon name="check" /> : num(i + 1)}</span>
                <b class="big" lang="ar" dir="rtl">{steps[i]!.map(show).join(" ")}</b>
                <Meter part={steps[i]!.reduce((sum, c) => sum + strength(memory[c]), 0) / steps[i]!.length} />
              </button>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
