import { useSignal } from "@preact/signals";
import { dateOf, type Saved } from "../engine/store";
import { layoutList } from "../layouts";
import { LayoutChoice } from "./parts";
import { change, erase, kept, lang, replace, restore, saved, setHarakat, touch } from "./state";
import { t } from "./strings";
import type { ComponentChildren } from "preact";

export function Settings() {
  const s = t();
  const { theme, sound, rain, keyboard, harakat } = saved.value;
  return (
    <main class="page settings">
      <h1 class="glow">{s.settings}</h1>
      <section class="card">
        <h2>{s.layout}</h2>
        <LayoutChoice ids={layoutList.map((l) => l.id)} />
        <a href="#why">{s.why}</a>
      </section>
      <section class="card">
        <h2>{s.practicing}</h2>
        <Switch on={harakat} set={setHarakat}>{s.harakat}</Switch>
        {!touch && <Switch on={keyboard} set={(on) => change({ keyboard: on })}>{s.showKeyboard}</Switch>}
        <Switch on={sound} set={(on) => change({ sound: on })}>{s.sound}</Switch>
        <Switch on={rain} set={(on) => change({ rain: on })}>{s.rain}</Switch>
      </section>
      <section class="card">
        <h2>{s.language}</h2>
        <Pills name="lang" label={s.language} value={lang.value} all={{ en: "English", ar: "العربية" }} set={(l) => change({ lang: l })} />
        <h2>{s.theme}</h2>
        <Pills name="theme" label={s.theme} value={theme} all={{ dark: s.dark, light: s.light }} set={(x) => change({ theme: x })} />
      </section>
      <Data />
      <p class="source soft">{s.source} <a href="https://github.com/jeranaias/mutawazin">GitHub</a></p>
    </main>
  );
}

function Switch({ on, set, children }: { on: boolean; set: (on: boolean) => void; children: ComponentChildren }) {
  return <label class="switch"><input type="checkbox" role="switch" checked={on} onChange={(e) => set(e.currentTarget.checked)} />{children}</label>;
}

/** One of a few. */
export function Pills<T extends string>({ name, label, value, all, set }: { name: string; label: string; value: T; all: Record<T, string>; set: (value: T) => void }) {
  return (
    <div class="pills" role="radiogroup" aria-label={label}>
      {(Object.keys(all) as T[]).map((x) => (
        <label key={x} class="pill"><input type="radio" class="unseen" name={name} checked={x === value} onChange={() => set(x)} />{all[x]}</label>
      ))}
    </div>
  );
}

function Data() {
  const s = t();
  /** What was there before it was erased or replaced, until the learner leaves this page. */
  const before = useSignal<Saved | null>(null);
  const said = useSignal("");
  const load = async (file: File) => {
    const old = saved.value;
    try {
      restore(await file.text());
      before.value = old;
      said.value = t().restored;
    } catch {
      said.value = s.badFile;
    }
  };
  const copy = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(saved.value)], { type: "application/json" }));
    link.download = `mutawazin-${dateOf()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  return (
    <section class="card">
      <h2>{s.data}</h2>
      <p class="soft">{kept.value ? s.privacy : s.unsaved}</p>
      <div class="row">
        <button class="plain" onClick={copy}>{s.backup}</button>
        <label class="plain">{s.restore}<input type="file" class="unseen" accept="application/json,.json" onChange={(e) => { const [file] = e.currentTarget.files!; e.currentTarget.value = ""; if (file) void load(file); }} /></label>
        <button class="plain" onClick={() => { before.value = erase(); said.value = s.erased; }}>{s.erase}</button>
      </div>
      <p role="status">
        {said.value}{" "}
        {before.value && <button class="link" onClick={() => { replace(before.value!); before.value = null; said.value = ""; }}>{s.undo}</button>}
      </p>
    </section>
  );
}
