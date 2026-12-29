/** Things to type: what comes with the app, and texts the learner has added. */
import { useSignal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { splitOwn } from "../engine/course";
import { strip } from "../engine/line";
import type { Text } from "../engine/store";
import type { Topic } from "../types";
import { Icon } from "./icons";
import { Meter } from "./parts";
import { bank, canType, layout, removeText, saved, saveText, start } from "./state";
import { num, t } from "./strings";

const TOPICS: Topic[] = ["wisdom", "everyday", "news", "service"];

export function Library() {
  const s = t();
  /** The text being changed, or 0 for a new one. */
  const open = useSignal<number | null>(null);
  /** Where a text was just deleted, and what brings it back. */
  const gone = useSignal<{ at: number; undo: () => void } | null>(null);
  const { texts } = saved.value;
  const own = texts.map((x, at) => (
    <Own key={x.id} {...x} edit={() => (open.value = x.id)} remove={() => (gone.value = { at, undo: removeText(x.id) })} />
  ));
  if (gone.value) {
    own.splice(gone.value.at, 0, (
      <p key={`gone${texts.length}`} class="card gone" role="status">
        {s.removed} <button class="link" ref={focus} onClick={() => { gone.value!.undo(); gone.value = null; }}>{s.undo}</button>
      </p>
    ));
  }
  const sample = (topic: Topic) => bank.sentences.find((x) => x.topic === topic)!.t;
  return (
    <main class="page library">
      <h1 class="glow">{s.library}</h1>
      <section>
        <h2>{s.ready}</h2>
        <div class="shelf">
          <Item name={s.words} note={s.countWords(bank.words.length)} text={bank.words.slice(0, 5).map((x) => x.w).join(" ")} go={() => start({ mode: "words" })} />
          {TOPICS.map((topic) => (
            <Item key={topic} name={s[topic]} note={s.countSentences(bank.sentences.filter((x) => x.topic === topic).length)} text={sample(topic)} go={() => start({ mode: "sentences", topic })} />
          ))}
        </div>
      </section>
      <section>
        <h2>{s.yours}</h2>
        {open.value === null
          ? <button class="card add" onClick={() => (open.value = 0)}><Icon name="plus" />{s.add}<span class="soft">{s.yoursLead}</span></button>
          : <Editor key={open.value} text={texts.find((x) => x.id === open.value)} close={() => (open.value = null)} />}
        <div class="shelf">{own}</div>
      </section>
    </main>
  );
}

function Item({ name, note, text, go }: { name: string; note: string; text: string; go: () => void }) {
  return (
    <button class="card item" onClick={go}>
      <b>{name}</b>
      <span class="soft">{note}</span>
      <span class="verse" lang="ar" dir="rtl">{strip(text)}</span>
    </button>
  );
}

/** The button that was pressed is gone, so the next one takes its place. */
const focus = (button: HTMLElement | null) => button?.focus();

function Own({ id, text, at, edit, remove }: Text & { edit: () => void; remove: () => void }) {
  const s = t();
  const lines = splitOwn(text, layout.value);
  const now = at % (lines.length || 1);
  const name = strip(lines[0]?.t ?? text);
  return (
    <div class="card item own">
      <button class="cover" onClick={() => start({ mode: "own", text: id })}>
        <span class="verse" lang="ar" dir="rtl">{name}</span>
        <span class="soft">{s.lineOf(num(now + 1), num(lines.length))}</span>
        <Meter part={now / lines.length} />
      </button>
      <button class="tool" aria-label={`${s.edit}: ${name}`} onClick={edit}><Icon name="edit" /></button>
      <button class="tool" aria-label={`${s.remove}: ${name}`} onClick={remove}><Icon name="remove" /></button>
    </div>
  );
}

function Editor({ text, close }: { text: Text | undefined; close: () => void }) {
  const s = t();
  const box = useRef<HTMLTextAreaElement>(null);
  const empty = useSignal(false);
  useEffect(() => box.current?.focus(), []);
  const keep = () => {
    const now = box.current!.value;
    if (canType(now)) saveText(now, text?.id);
    else empty.value = true;
  };
  return (
    <form class="card editor" onSubmit={(e) => { e.preventDefault(); keep(); }}>
      <label for="own">{s.ownLabel}</label>
      <p class="soft">{s.ownList} <span lang="ar" dir="rtl">{s.ownExample}</span></p>
      <textarea id="own" ref={box} dir="rtl" lang="ar" rows={6} spellcheck={false}>{text?.text}</textarea>
      {empty.value && <p role="alert">{s.ownEmpty}</p>}
      <div class="row">
        <button class="go small" type="submit">{s.ownStart}</button>
        <button class="plain" type="button" onClick={close}>{s.cancel}</button>
      </div>
    </form>
  );
}
