import { useLayoutEffect } from "preact/hooks";
import { Home } from "./Home";
import { Icon } from "./icons";
import { Lessons } from "./Lessons";
import { Library } from "./Library";
import { release } from "./parts";
import { Practice } from "./Practice";
import { Progress } from "./Progress";
import { Settings } from "./Settings";
import { change, lang, news, page, saved, typing, type Page } from "./state";
import { num, t } from "./strings";
import { Why } from "./Why";

const VIEWS = { home: Home, lessons: Lessons, library: Library, progress: Progress, settings: Settings, practice: Practice, why: Why };
const LINKS = ["home", "lessons", "library", "progress", "settings"] as const satisfies Page[];

export function App() {
  const { theme } = saved.value;
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.lang = lang.value;
    root.dir = lang.value === "ar" ? "rtl" : "ltr";
    root.dataset.theme = theme;
    document.querySelector<HTMLMetaElement>("meta[name=theme-color]")!.content = getComputedStyle(root).backgroundColor;
  }, [lang.value, theme]);
  const name = page.value === "home" || page.value === "practice" ? "" : t()[page.value];
  useLayoutEffect(() => void (document.title = name ? `${name} | ${t().name}` : t().title), [name, lang.value]);

  const View = VIEWS[page.value];
  return (
    <div class={`app at-${page.value} ${typing.value ? "typing" : ""}`}>
      <Side />
      <View />
      <News />
    </div>
  );
}

function Side() {
  const s = t();
  const dark = saved.value.theme === "dark";
  return (
    <header class="side">
      <a class="brand" href="#home" onClick={release}>
        <Logo />
        <span class="glow">{s.name}</span>
      </a>
      <nav aria-label={s.pages}>
        {LINKS.map((to) => (
          <a key={to} href={`#${to}`} aria-current={page.value === to ? "page" : undefined} onClick={release}>
            <Icon name={to} />
            <span>{s[to]}</span>
          </a>
        ))}
      </nav>
      <div class="quick">
        <button aria-label={`${s.theme}: ${dark ? s.light : s.dark}`} onClick={(e) => { release(e); change({ theme: dark ? "light" : "dark" }); }}>
          <Icon name={dark ? "sun" : "moon"} />
        </button>
        <button lang={lang.value === "ar" ? "en" : "ar"} onClick={(e) => { release(e); change({ lang: lang.value === "ar" ? "en" : "ar" }); }}>
          <Icon name="globe" />
          <span>{s.other}</span>
        </button>
      </div>
    </header>
  );
}

function Logo() {
  return (
    <svg class="logo" viewBox="6 4 52 52" aria-hidden="true">
      <linearGradient id="brand" gradientUnits="userSpaceOnUse" x1="8" y1="8" x2="56" y2="56"><stop offset="0" /><stop offset="0.45" /><stop offset="1" /></linearGradient>
      <path pathLength="1" d="M12 48 16 12Q18 8 20 10V38" />
      <path pathLength="1" d="M20 38Q28 50 32 44 36 50 44 38" />
      <path pathLength="1" d="M44 38V10Q46 8 48 12L52 48" />
      <circle cx="20" cy="52" r="2.4" />
      <circle cx="44" cy="52" r="2.4" />
    </svg>
  );
}

/** Levels and achievements, for a few seconds each. */
function News() {
  const s = t();
  return (
    <div class="news" role="status">
      {news.value.map((item) => (
        <p key={item}>
          <span class="label">{typeof item === "number" ? s.leveledUp : s.won}</span>
          <b>{typeof item === "number" ? s.level(num(item)) : s.goals[item]}</b>
        </p>
      ))}
    </div>
  );
}
