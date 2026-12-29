import { describe, expect, it } from "vitest";
import { known, nextPrompt, ready, splitOwn, withMarks, type Ask, type Bank, type Progress, type Prompt } from "../src/engine/course";
import { isMark, press, result, startLine, strip, type Line } from "../src/engine/line";
import { note, strength, type CharRecord, type Memory } from "../src/engine/memory";
import { charAt, layoutById, layoutList, strokeFor } from "../src/layouts";
import type { Layout, Press, Topic } from "../src/types";

/** Real words with their marks, most frequent first (order from wordfreq). */
const WORDS = `
فِي in|مِنْ from|عَلَى on|لَا no|إِلَى to|مَا what|هَذَا this|مَعَ with|كُلّ all|هُوَ he|ذَلِكَ that|لَمْ did not|بَيْن between
هِيَ she|أَيْضًا also|بَعْض some|إِذَا if|يَوْم day|هُنَاك there|لِي to me|عَام year|أَنْتَ you|الآن now|عَدَد number|أُخْرَى other
هُنَا here|هَلْ whether|كَيْفَ how|أَنَا I|آخَر another|جِدًّا very|مَدِينَة city|مِصْر Egypt|عَمَل work|لَنَا to us|رَئِيس president
سَنَة year|كَبِير big|وَقْت time|طَرِيق road|أُمّ mother|جَدِيد new|مِلْيُون million|دَاخِل inside|ثَلَاثَة three|نِظَام system
فَوْق above|رَجُل man|سُورِيَا Syria|وَلَد boy|كُتُب books|شَهْر month|اِسْم name|كِتَاب book|فَرِيق team|وَزِير minister|عِلْم science
صَبَاح morning|جَامِعَة university|لُبْنَان Lebanon|رَسُول messenger|كَثِير many|فِكْرَة idea|قِصَّة story|جُزْء part|بَيْت house
مَسَاء evening|مَكْتَب office|جَمِيل beautiful|حَرْب war|خَمْسَة five|حُكُومَة government|صَوْت voice|مُشْكِلَة problem|مَتَى when
عَائِلَة family|مَلِك king|مَدْرَسَة school|بَاب door|يَد hand|سَيَّارَة car|مَنْزِل home|أَيْنَ where|رُؤْيَة vision|غَدًا tomorrow
ظُهْر noon|مُحَافَظَة province|طَالِب student|خَيْر good|بِنْت girl|شَبَاب youth|أَرْض land|لُغَة language|غُرْفَة room|قَلْب heart
حُبّ love|سُؤَال question|سُوق market|شَارِع street|مُؤْتَمَر conference|قَائِد commander|صَغِير small|عَرَبِيّ Arab|نُور light
مُسْلِم Muslim|حَدِيث talk|جَيْش army|صَدِيق friend|بَيَان statement|قَرِيب near|ذَهَب gold|بَنَات girls|مُسْتَشْفَى hospital|نِسَاء women
مَوْت death|خَبَر news item|بَحْث research|مِتْر metre|سَلَام peace|مُرُور traffic|نَهْر river|أَمَل hope|نَظَر sight|بَلَد country
مَاء water|طَائِرَة plane|ثَقَافَة culture|تَمْر dates|بَنْك bank|مِيل mile|نَار fire|وَظِيفَة job|لَوْن color|مَال money|طَبِيب doctor
آلَة machine|جَبَل mountain|ضَابِط officer|مَرِيض ill|زَوْج husband|شَمْس sun|هَاتِف phone|بَحْر sea|دَم blood|دَرْس lesson|شُغْل work
اِنْتِظَار waiting|مَسْؤُول official|أُسْتَاذ professor|نَوْم sleep|لَيِّن soft|طَعَام food|أَب father|زَيْت oil|أَبْيَض white|كَلْب dog
رِيَاضَة sport|إِعْلَام media|بَشَر people|حَظّ luck|شُكْر thanks|أَكْل food|مَطَر rain|ضَيْف guest|لَيْل night|غَنِيّ rich|مُؤْمِن believer
كُرْسِيّ chair|سَمَاء sky|إِجَازَة holiday|يَمِين right|شَاي tea|وَرَق paper|نِيل Nile|نَظِيف clean|فِيل elephant|قَهْوَة coffee|قَلَم pen
إِسْلَام Islam|أَخْضَر green|سُور wall|أَخ brother|نَبَات plant|خُبْز bread|نَمِر tiger|ثَوْب garment|مِرْآة mirror|شِتَاء winter
تَمْرِين exercise|لَذِيذ delicious|لَبَن milk|تِلْمِيذ pupil|بُسْتَان orchard|قُرْآن Quran|مَلَل boredom|رَمْل sand`;

const SENTENCES = `
everyday|هَذَا كِتَابٌ جَدِيدٌ.|This is a new book.
everyday|عِنْدِي سُؤَالٌ وَاحِدٌ.|I have one question.
everyday|أُرِيدُ قَهْوَةً وَخُبْزًا مِنْ فَضْلِكَ.|I'd like coffee and bread, please.
everyday|أَيْنَ مَحَطَّةُ الْقِطَارِ؟|Where is the train station?
everyday|سَكَنَ أَخِي فِي بَيْتٍ قَدِيمٍ.|My brother lived in an old house.
everyday|فِي الْمَدِينَةِ سُوقٌ كَبِيرٌ، وَفِيهَا نَهْرٌ.|The city has a big market, and a river.
everyday|سَأَزُورُ الطَّبِيبَ غَدًا.|I will visit the doctor tomorrow.
news|عَقَدَ الْوَزِيرُ مُؤْتَمَرًا صَحَفِيًّا.|The minister held a press conference.
news|أَعْلَنَتِ الْحُكُومَةُ خُطَّةً جَدِيدَةً.|The government announced a new plan.
news|وَصَلَ الرَّئِيسُ مَعَ وَفْدٍ كَبِيرٍ.|The president arrived with a large delegation.
news|نَزَلَ مَطَرٌ غَزِيرٌ فِي الشَّمَالِ.|Heavy rain fell in the north.
news|مَتَى تَبْدَأُ الِانْتِخَابَاتُ؟|When do the elections begin?
service|اجْتَمَعَ الْقَائِدُ مَعَ ضُبَّاطٍ مِنَ الْجَيْشِ.|The commander met with officers from the army.
service|طَلَبَ الضَّابِطُ تَقْرِيرًا كَامِلًا.|The officer asked for a full report.
service|يَعْمَلُ الْمُتَرْجِمُ فِي سِفَارَةٍ.|The translator works in an embassy.
service|هَلْ وَصَلَتْ رِسَالَةٌ مِنَ السَّفِيرِ؟|Has a letter arrived from the ambassador?`;

const nfc = (s: string) => s.normalize("NFC");
const bank: Bank = {
  words: WORDS.trim().split(/[|\n]/).map((x) => ({ w: nfc(x.slice(0, x.indexOf(" "))), g: x.slice(x.indexOf(" ") + 1) })),
  sentences: SENTENCES.trim().split("\n").map((x) => {
    const [topic, t, g] = x.split("|");
    return { t: nfc(t!), g: g!, topic: topic as Topic };
  }),
};

const mutawazin = layoutById("mutawazin");
const arabic101 = layoutById("arabic101");
const FATHA = "\u064E", KASRA = "\u0650", SHADDA = "\u0651";
const POINTS = "،.؟";

/** Repeatable randomness (mulberry32). */
function seeded(a: number): () => number {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The press that types a character. */
const keyFor = (layout: Layout, char: string, time = 0): Press => {
  const { code, shift, altgr } = strokeFor(layout, char)!;
  return { code, key: "", shift, altgr, time };
};
const at = (code: string, shift = false, time = 0): Press => ({ code, key: "", shift, altgr: false, time });
/** Type characters in this order, 100 ms apart. */
const type = (line: Line, layout: Layout, text: string) =>
  [...text].map((c, i) => press(line, keyFor(layout, c, 1000 + 100 * i), layout).outcome).join(" ");
const due = (line: Line) => line.targets.map((t) => t.char).join("");

const ask = (over: Partial<Ask> = {}): Ask => ({
  layout: mutawazin, mode: "learn", progress: { step: 0, memory: {} }, harakat: false, topic: "everyday", own: [], ownAt: 0, recent: [],
  random: seeded(1), ...over,
});
const practiced = (chars: Iterable<string>, record: Partial<CharRecord> = {}): Memory =>
  Object.fromEntries([...chars].map((c) => [c, { hits: 60, slips: 2, ms: 400, acc: 0.97, ...record }]));
/** Deal lines the way the interface does, remembering the last 24 words. */
function deal(n: number, over: Partial<Ask>, from = bank): Prompt[] {
  const base = ask(over);
  let recent: string[] = [];
  return Array.from({ length: n }, () => {
    const p = nextPrompt({ ...base, recent }, from);
    recent = [...(base.mode === "sentences" ? [p.text] : p.words.map((w) => w.w)), ...recent].slice(0, 24);
    return p;
  });
}

describe("a line of text", () => {
  it("tells marks from letters, and strips what a bare line leaves out", () => {
    expect([..."ًٌٍَُِّْ"].every(isMark)).toBe(true);
    expect(["ب", "ـ", "\u0670", " ", "", FATHA + SHADDA].some(isMark)).toBe(false);
    expect(strip("مُدَرِّسَةٌ هٰذَا جمـــيل")).toBe("مدرسة هذا جميل");
  });

  it("asks for a shadda before its vowel, whichever way round the text stores them", () => {
    const shaddaFirst = `مدر${SHADDA}${KASRA}س`;
    const vowelFirst = `مدر${KASRA}${SHADDA}س`;
    for (const text of [shaddaFirst, vowelFirst]) {
      const line = startLine(text, mutawazin);
      expect(line.text).toBe(vowelFirst); // NFC
      expect(due(line)).toBe(shaddaFirst);
      expect(line.targets.every((t) => line.text[t.at] === t.char)).toBe(true);
    }
  });

  it("takes the marks of one letter in either order, and keeps slips with their mark", () => {
    for (const layout of layoutList) {
      expect(type(startLine("قِصَّة", layout), layout, `ق${KASRA}ص${SHADDA}${FATHA}ة`)).toBe("hit hit hit hit hit done");
      const line = startLine("قِصَّة", layout);
      type(line, layout, `ق${KASRA}ص`);
      press(line, keyFor(layout, "ة"), layout); // a slip while the shadda is due
      expect(type(line, layout, `${FATHA}${SHADDA}ة`)).toBe("hit hit done");
      expect(due(line)).toBe(`ق${KASRA}ص${FATHA}${SHADDA}ة`);
      expect(line.slips).toEqual([0, 0, 0, 0, 1, 0]);
    }
  });

  it("does not take a mark that belongs to another letter, or before its own", () => {
    const line = startLine("بَتِ", mutawazin);
    expect(type(line, mutawazin, `${FATHA}ب${KASRA}${FATHA}ت${KASRA}`)).toBe("slip hit slip hit hit done");
    expect(line.slips).toEqual([1, 1, 0, 0]);
  });

  it("types two letters with one key on Arabic 101", () => {
    const line = startLine("لا لأ لإ لآ", arabic101);
    const keys = [at("KeyB"), at("Space"), at("KeyG", true), at("Space"), at("KeyT", true), at("Space"), at("KeyB", true)];
    const did = keys.map((k, i) => press(line, { ...k, time: 500 * i }, arabic101));
    expect(did.map((d) => d.outcome)).toEqual(["hit", "hit", "hit", "hit", "hit", "hit", "done"]);
    expect(did[0]).toMatchObject({ typed: "لا", target: { char: "ل" } });
    expect([line.pos, line.presses, result(line).accuracy]).toEqual([11, 11, 1]);
    // The alef took the color of the hand that typed it, not of the hand it usually belongs to.
    expect(line.targets.slice(0, 2).map((t) => t.stroke.hand)).toEqual(["L", "L"]);
    expect(strokeFor(arabic101, "ا")!.hand).toBe("R");
    // One letter at a time works too.
    expect(type(startLine("لا", arabic101), arabic101, "لا")).toBe("hit done");
  });

  it("counts the two-letter key as one slip where only one of its letters fits", () => {
    for (const text of ["لو", "لأ", "لَا", "ل"]) {
      const line = startLine(text, arabic101);
      expect(press(line, at("KeyB"), arabic101).outcome).toBe("slip");
      expect([line.pos, line.presses, line.slips[0]]).toEqual([0, 1, 1]);
    }
  });

  it("flows past what the layout can't type, and still knows where everything is", () => {
    const line = startLine("هٰذَا😀؟", arabic101);
    expect(due(line)).toBe(`هذ${FATHA}ا؟`);
    expect(line.targets.at(-1)!.at).toBe(line.text.indexOf("؟"));
    expect(type(line, arabic101, `هذ${FATHA}ا؟`)).toBe("hit hit hit hit done");
  });

  it("ends on punctuation, with Shift where the layout needs it", () => {
    for (const layout of layoutList) {
      const line = startLine("كيف؟", layout);
      type(line, layout, "كيف");
      expect(press(line, { ...keyFor(layout, "؟"), shift: false }, layout).outcome).toBe("slip");
      expect(press(line, keyFor(layout, "؟"), layout).outcome).toBe("done");
    }
  });

  it("types with AltGr and Shift together", () => {
    expect(strokeFor(mutawazin, "گ")).toMatchObject({ code: "KeyU", shift: true, altgr: true });
    expect(strokeFor(mutawazin, "ک")).toMatchObject({ code: "KeyU", shift: false, altgr: true });
    expect([false, true].map((shift) => charAt(mutawazin, "KeyU", shift, true))).toEqual(["ک", "گ"]);
    // Where the pair has nothing of its own, AltGr decides.
    expect(charAt(mutawazin, "KeyC", true, true)).toBe("پ");
  });

  it("types the letters behind AltGr", () => {
    expect(type(startLine("چنگ", mutawazin), mutawazin, "چنگ")).toBe("hit hit done");
  });

  it("forgives a space before the line starts, but not in the middle of a word", () => {
    const line = startLine("باب", mutawazin);
    expect(press(line, at("Space"), mutawazin).outcome).toBe("ignored");
    expect(line.presses).toBe(0);
    type(line, mutawazin, "ل"); // a slip is not a start
    expect(press(line, at("Space"), mutawazin).outcome).toBe("ignored");
    type(line, mutawazin, "ب");
    expect(press(line, at("Space"), mutawazin).outcome).toBe("slip");
    // Text that begins with a space must not become a dead end.
    expect(type(startLine(" ب", mutawazin), mutawazin, " ب")).toBe("hit done");
  });

  it("ignores keys that type nothing, and everything after the end", () => {
    const line = startLine("لا", mutawazin);
    for (const code of ["ShiftLeft", "Enter", "ArrowLeft", "F5", "Numpad1"]) expect(press(line, at(code), mutawazin).outcome).toBe("ignored");
    expect(line.presses).toBe(0);
    expect(type(line, mutawazin, "لا")).toBe("hit done");
    const score = result(line);
    expect(type(line, mutawazin, "لا ")).toBe("ignored ignored ignored");
    expect(result(line)).toEqual(score);
  });

  it("goes by the text a soft keyboard sends when it names no key", () => {
    const soft = (key: string, code = ""): Press => ({ code, key, shift: false, altgr: false, time: 0 });
    const line = startLine("سلام", mutawazin);
    const keys = [soft("Shift"), soft("Unidentified", "Unidentified"), soft("س"), soft("Backspace"), soft("b"), soft("لا"), soft("م", "Unidentified")];
    expect(keys.map((k) => press(line, k, mutawazin).outcome)).toEqual(["ignored", "ignored", "hit", "ignored", "slip", "hit", "done"]);
  });

  it("times each hit from the one before, through slips but not through breaks", () => {
    const line = startLine("كتاب", mutawazin);
    const did = (char: string, time: number) => press(line, keyFor(mutawazin, char, time), mutawazin).latency;
    expect(did("ك", 0)).toBe(null);
    expect(did("م", 200)).toBe(null); // a slip
    expect(did("ت", 500)).toBe(500);
    expect(did("ا", 5500)).toBe(5000);
    expect(did("ب", 10501)).toBe(null);
    expect(result(line).ms).toBe(14_000); // 10.5 seconds for three gaps, the last a break that counts as five, and 3.5 more for the first key
  });

  it("counts a break as five seconds, however long it was", () => {
    const speed = (gap: number) => {
      const line = startLine("كتاب", mutawazin);
      [..."كتاب"].forEach((c, i) => press(line, keyFor(mutawazin, c, i * 1000 + (i > 1 ? gap : 0)), mutawazin));
      return result(line).wpm;
    };
    expect(speed(20_000)).toBeCloseTo((3 / 5) / (7 / 60)); // three keys after the first: two ordinary gaps and a break
    expect(speed(3_600_000)).toBe(speed(20_000));
    expect(speed(0)).toBeCloseTo(12);
  });

  it("does not flatter someone who needs more than five seconds a key", () => {
    const line = startLine("كتاب".repeat(5), mutawazin);
    [...line.text].forEach((c, i) => press(line, keyFor(mutawazin, c, i * 5100), mutawazin));
    expect(result(line).wpm).toBeCloseTo(60 / 5.1 / 5, 1);
  });

  it("points to the لا key on Arabic 101 where it types both letters, and to two keys elsewhere", () => {
    const pointsTo = (text: string, layout: Layout) => startLine(text, layout).targets.map((t) => (t.stroke.shift ? "Shift+" : "") + t.stroke.code);
    expect(pointsTo("لا", arabic101)).toEqual(["KeyB", "KeyH"]);
    expect(pointsTo("لأ لإ لآ", arabic101)).toEqual(["Shift+KeyG", "Shift+KeyH", "Space", "Shift+KeyT", "Shift+KeyY", "Space", "Shift+KeyB", "Shift+KeyN"]);
    expect(pointsTo("لَا", arabic101)).toEqual(["KeyG", "Shift+KeyQ", "KeyH"]); // the fatha is in the way
    expect(pointsTo("ل ا", arabic101)).toEqual(["KeyG", "Space", "KeyH"]);
    expect(pointsTo("لا", mutawazin)).toEqual(["KeyD", "KeyK"]);
    // The two letters still count, in the colors of the hands that typed them.
    const line = startLine("لا", arabic101);
    expect(type(line, arabic101, "لا")).toBe("hit done");
    expect(line.targets.map((t) => t.stroke.hand)).toEqual(["L", "R"]);
  });

  it("scores speed in words of five keys, and accuracy by presses", () => {
    const line = startLine("كتاب كتاب ", mutawazin); // 10 keys
    [..."كتاب كتاب "].forEach((c, i) => press(line, keyFor(mutawazin, c, 3000 + i * 1000), mutawazin));
    expect(result(line)).toEqual({ wpm: 12, accuracy: 1, ms: 10_000 }); // the first key gets the average time of the other nine
    const sloppy = startLine("باب", mutawazin);
    type(sloppy, mutawazin, "بلاب");
    expect(result(sloppy).accuracy).toBe(3 / 4);
    expect(result(sloppy).wpm).toBeCloseTo(80); // the two after the first took 0.3 seconds, slip and all
  });

  it("is as fast on a single word as on a whole line", () => {
    const speed = (text: string) => {
      const line = startLine(text, mutawazin);
      [...text].forEach((c, i) => press(line, keyFor(mutawazin, c, i * 500), mutawazin));
      return result(line).wpm;
    };
    for (const text of ["من", "كتاب", "كتاب كتاب كتاب كتاب كتاب"]) expect(speed(text)).toBeCloseTo(24);
  });

  it("never scores NaN or Infinity", () => {
    const untouched = startLine("باب", mutawazin);
    const onlySlips = startLine("باب", mutawazin);
    press(onlySlips, keyFor(mutawazin, "ل"), mutawazin);
    const oneHit = startLine("ب", mutawazin);
    press(oneHit, keyFor(mutawazin, "ب", 5), mutawazin);
    const allAtOnce = startLine("باب", mutawazin);
    for (const c of "باب") press(allAtOnce, keyFor(mutawazin, c, 5), mutawazin);
    for (const line of [untouched, onlySlips, oneHit, allAtOnce, startLine("", mutawazin)]) {
      const score = result(line);
      expect(Object.values(score).every(Number.isFinite)).toBe(true);
      expect(score.wpm).toBe(0);
    }
  });
});

describe("memory", () => {
  const after = (presses: [ok: boolean, ms: number | null][]) => {
    const m: Memory = {};
    for (const [ok, ms] of presses) note(m, "ب", ok, ms);
    return m["ب"]!;
  };
  const times = <T>(n: number, x: T) => Array.from({ length: n }, () => x);

  it("trusts a key after a handful of clean, fair hits, and stops after a couple of slips", () => {
    expect(strength(undefined)).toBe(0);
    expect(strength(after(times(3, [true, 200])))).toBeLessThan(0.5);
    expect(strength(after(times(6, [true, 900])))).toBeGreaterThanOrEqual(0.5);
    const solid = times<[boolean, number]>(40, [true, 400]);
    expect(strength(after([...solid, [false, null], [true, 700]]))).toBeGreaterThanOrEqual(0.5);
    expect(strength(after([...solid, [false, null], [false, null], [true, 700]]))).toBeLessThan(0.5);
  });

  it("rises with hits, accuracy and speed, from 0 to 1", () => {
    const base = { hits: 5, slips: 1, ms: 800, acc: 0.9 };
    for (const better of [{ hits: 6 }, { acc: 0.95 }, { ms: 600 }]) expect(strength({ ...base, ...better })).toBeGreaterThan(strength(base));
    expect(strength(after(times(60, [true, 250])))).toBeCloseTo(1);
    expect(strength(after(times(60, [false, null])))).toBe(0);
  });

  it("does not take a key that was never timed for a fast one", () => {
    expect(strength(after(times(30, [true, null])))).toBeLessThan(strength(after(times(30, [true, 1000]))));
    // A line's first press has no time. The first that does counts in full.
    expect(after([[true, null], [true, null], [true, 1200]]).ms).toBe(1200);
  });

  it("lets old slips fade, and is not thrown by one slow press", () => {
    expect(after([...times<[boolean, null]>(20, [false, null]), ...times<[boolean, number]>(40, [true, 400])]).acc).toBeGreaterThan(0.95);
    expect(after([...times<[boolean, number]>(40, [true, 300]), [true, 4900]]).ms).toBeLessThan(800);
  });
});

describe.each(layoutList.map((l) => [l.id, l] as const))("lessons on %s", (_, layout) => {
  const steps = layout.steps.map((fresh, step) => ({ step, fresh, can: known(layout, step) }));
  /** Lines for one step at three stages: brand new, just past the drill, and practiced. */
  const lines = (step: number, n = 12) => {
    const { can, fresh } = steps[step]!;
    const old = [...can].filter((c) => !fresh.includes(c));
    return [practiced(old), { ...practiced(old), ...practiced(fresh, { hits: 5 }) }, practiced(can)].map((memory, stage) =>
      deal(n, { layout, progress: { step, memory }, random: seeded(100 * step + stage) }),
    );
  };

  it("uses only characters met so far, in a line that fits", () => {
    for (const { step, can } of steps) {
      for (const p of lines(step).flat()) {
        expect([...p.text].filter((c) => c !== " " && !can.has(c)), p.text).toEqual([]);
        expect(p.text).toMatch(/^\S+( \S+)+$/);
        expect(p.text).toBe(nfc(p.text));
        expect(strip(p.text).length, p.text).toBeLessThanOrEqual(33);
        expect(startLine(p.text, layout).targets.length).toBe(p.text.length);
      }
    }
  });

  it("brings in every new character at least twice a line", () => {
    for (const { step, fresh } of steps) {
      for (const p of lines(step).flat()) for (const c of fresh) expect(p.text.split(c).length - 1, `${c} in ${p.text}`).toBeGreaterThanOrEqual(2);
    }
  });

  it("opens a new step with a drill, then turns to 5 to 7 real words, most with a new letter", () => {
    const glosses = new Map(bank.words.map((x) => [x.w, x.g]));
    const real = new Set([...glosses.keys(), ...bank.sentences.flatMap((s) => s.t.match(/[\p{L}\p{M}]+/gu)!)]);
    for (const { step, fresh, can } of steps.slice(1)) {
      const [first, soon, later] = lines(step);
      const usable = bank.words.filter((x) => [...strip(x.w)].every((c) => can.has(c))).length;
      const opening = first![0]!;
      expect(real.has(opening.words[0]!.w), opening.text).toBe(false);
      expect(real.has(opening.words.at(-1)!.w), opening.text).toBe(true);
      const letters = fresh.filter((c) => !POINTS.includes(c));
      for (const p of [...soon!, ...later!]) {
        expect(p.words.filter((w) => !real.has(w.w)).map((w) => w.w)).toEqual([]);
        expect(p.words.length).toBeGreaterThanOrEqual(5);
        expect(p.words.length).toBeLessThanOrEqual(7);
        // A word comes back only when there aren't enough to fill the line.
        expect(new Set(p.words.map((w) => w.w)).size, p.text).toBe(Math.min(usable, p.words.length));
        for (const w of p.words) expect(w.g, w.w).toBe(glosses.get(w.w) ?? null);
        const having = p.words.filter((w) => letters.some((c) => w.w.includes(c))).length;
        if (letters.length) expect(having * 2, p.text).toBeGreaterThan(p.words.length);
      }
    }
  });

  it("starts with nothing but alef, lam and لا, never the same line twice running", () => {
    const seen = lines(0).flat().map((p) => p.text);
    expect(new Set(seen.flatMap((t) => t.split(" ")))).toEqual(new Set(["ا", "ل", "لا"]));
    expect(seen[0]).toContain("لا لا"); // the one word there is, more than once
    expect(seen[0]).not.toBe(seen[1]);
  });

  it("puts points after words and ends on a full stop or question mark", () => {
    for (const { step, fresh } of steps.filter((s) => s.fresh.some((c) => POINTS.includes(c)))) {
      for (const p of lines(step).flat()) {
        expect(p.text).not.toMatch(/(^| )[،.؟]|[،.؟]\S/);
        expect(p.text).toMatch(/[.؟]$/);
        expect(p.words.some((w) => /[،.؟]/.test(p.text.slice(w.at, w.at + w.len)))).toBe(false);
        // Where only one is taught, it doesn't go after every word.
        const used = [...p.text].filter((c) => POINTS.includes(c)).length;
        if (fresh.filter((c) => POINTS.includes(c)).length === 1) expect(used, p.text).toBeLessThan(p.words.length);
      }
    }
  });

  it("shows marks only from the step that teaches them, on whole words", () => {
    const first = layout.steps.findIndex((s) => s.some(isMark));
    expect(first).toBe(layout.steps.length - 3);
    expect(lines(first - 1).flat().some((p) => [...p.text].some(isMark))).toBe(false);
    for (const { step, can } of steps.slice(first)) {
      const [drill, , later] = lines(step);
      expect(drill![0]!.text).toMatch(/^.[\u064B-\u0652]/); // a letter and its mark
      // Nothing was quietly left off: each word is spelt exactly as the bank has it.
      for (const p of later!) for (const w of p.words) expect(p.text.slice(w.at, w.at + w.len)).toBe(w.w);
      // Tanwin fath is written with an alef after it, except on ة and ء.
      for (const p of [...drill!, ...later!]) expect(p.text).not.toMatch(/[^ةء]\u064B( |$)/);
      expect([...can].filter(isMark).length).toBe([3, 5, 8][step - first]);
    }
  });

  it("ignores the harakat switch", () => {
    const progress = { step: 5, memory: {} };
    const [off, on] = [false, true].map((harakat) => deal(5, { layout, progress, harakat, random: seeded(3) }).map((p) => p.text));
    expect(on).toEqual(off);
  });

  it("can be finished whatever is in the bank, even when random is stuck", () => {
    const banks: Bank[] = [
      { words: [], sentences: [] },
      { words: [{ w: "بَاب", g: "door" }], sentences: [] },
      { words: [{ w: "اِسْتِقْبَالَات", g: "receptions" }], sentences: bank.sentences.slice(0, 1) },
      { words: bank.words.slice(0, 20), sentences: [] }, // plenty of words, but none with some letters
    ];
    for (const from of banks) {
      for (const random of [() => 0, () => 0.999999, seeded(5)]) {
        const p: Progress = { step: 0, memory: {} };
        for (; p.step < layout.steps.length; p.step++) {
          let n = 0;
          for (; !ready(layout, p) && n < 12; n++) {
            const { text } = nextPrompt(ask({ layout, progress: p, random }), from);
            expect(text.trim().length).toBeGreaterThan(0);
            for (const t of startLine(text, layout).targets) note(p.memory, t.char, true, 500);
          }
          expect(n, `lines for step ${p.step + 1}`).toBeLessThan(12);
        }
      }
    }
  });
});

describe("unlocking the next step", () => {
  const good = { hits: 12, slips: 1, ms: 900, acc: 0.92 };
  const at0 = (a: Partial<CharRecord>, b: Partial<CharRecord>) => ready(mutawazin, { step: 0, memory: { ا: { ...good, ...a }, ل: { ...good, ...b } } });

  it("needs every character, enough hits and good recent accuracy", () => {
    expect(at0({}, {})).toBe(true);
    expect(at0({}, { hits: 4, acc: 1 })).toBe(false);
    expect(at0({ hits: 500, acc: 0.6 }, {})).toBe(false);
    expect(ready(mutawazin, { step: 0, memory: { ا: good } })).toBe(false);
  });

  it("works on the last step, and has nothing to unlock past it", () => {
    const memory = practiced(mutawazin.steps.flat());
    expect(ready(mutawazin, { step: 21, memory })).toBe(true);
    expect(ready(mutawazin, { step: 22, memory })).toBe(false);
  });

  /** Lines each step takes a learner whose slips fall from `from` to `to` as they practice. */
  function linesPerStep(layout: Layout, slip: { from: number; to: number }, seed: number): number[] {
    const random = seeded(seed);
    const progress: Progress = { step: 0, memory: {} };
    const codes = Object.keys(layout.keys);
    let recent: string[] = [];
    let time = 0;
    return layout.steps.map((_, step) => {
      progress.step = step;
      let n = 0;
      while (n < 80 && !(n && ready(layout, progress))) {
        const p = nextPrompt(ask({ layout, progress, recent, random }), bank);
        recent = [...p.words.map((w) => w.w), ...recent].slice(0, 24);
        const line = startLine(p.text, layout);
        for (let next = line.targets[0]; next; next = line.targets[line.pos]) {
          const chance = slip.to + (slip.from - slip.to) * Math.exp(-(progress.memory[next.char]?.hits ?? 0) / 12);
          const right = keyFor(layout, next.char, (time += 700));
          const r = press(line, random() < chance ? { ...right, code: codes[Math.floor(random() * codes.length)]! } : right, layout);
          if (r.target && r.outcome !== "ignored") note(progress.memory, r.target.char, r.outcome !== "slip", r.latency);
        }
        n++;
      }
      return n;
    });
  }
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

  it.each(layoutList.map((l) => [l.id, l] as const))("takes a careful beginner three or four lines a step on %s, and a careless one longer", (_, layout) => {
    const run = (slip: { from: number; to: number }) => [1, 2, 3, 4, 5].flatMap((seed) => linesPerStep(layout, slip, seed));
    const careful = run({ from: 0.12, to: 0.03 });
    const average = run({ from: 0.18, to: 0.07 });
    const careless = run({ from: 0.32, to: 0.18 });
    expect(mean(careful)).toBeGreaterThan(2.8);
    expect(mean(careful)).toBeLessThan(4);
    expect(Math.min(...careful)).toBeGreaterThan(1);
    expect(Math.max(...careful)).toBeLessThan(10);
    expect(mean(average)).toBeLessThan(5);
    expect(mean(careless)).toBeGreaterThan(mean(average) + 1); // sloppy typing does not sail through
    expect(Math.max(...careless)).toBeLessThan(80); // but nobody is stuck
  });
});

describe("words", () => {
  const rank = new Map(bank.words.map((x, i) => [x.w, i]));
  const all = mutawazin.steps.flat();
  const dealt = (memory: Memory, over: Partial<Ask> = {}) => deal(300, { mode: "words", progress: { step: 0, memory }, ...over });

  it("deals 6 to 8 words from the bank, none from the line before", () => {
    const lines = dealt({});
    lines.forEach((p, i) => {
      expect(p.words.length).toBeGreaterThanOrEqual(6);
      expect(p.words.length).toBeLessThanOrEqual(8);
      expect(strip(p.text).length).toBeLessThanOrEqual(32);
      const before = lines[i - 1]?.words.map((w) => w.w) ?? [];
      expect(p.words.filter((w) => before.includes(w.w) || !rank.has(w.w))).toEqual([]);
      expect(new Set(p.words.map((w) => w.w)).size).toBe(p.words.length);
    });
  });

  it("leans toward common words at first", () => {
    const typical = (memory: Memory) => {
      const ranks = dealt(memory).flatMap((p) => p.words.map((w) => rank.get(w.w)!));
      return ranks.reduce((a, b) => a + b, 0) / ranks.length;
    };
    expect(typical({})).toBeLessThan(0.85 * typical(practiced(all, { hits: 500 })));
  });

  it("leans toward weak letters always", () => {
    const share = (memory: Memory) => {
      const words = dealt(memory).flatMap((p) => p.words);
      return words.filter((w) => w.w.includes("ظ")).length / words.length;
    };
    for (const hits of [20, 500]) {
      const strong = practiced(all, { hits });
      expect(share({ ...strong, ...practiced("ظ", { hits, ms: 1500, acc: 0.7 }) })).toBeGreaterThan(3 * share(strong));
    }
  });

  it("shows marks only when asked, and always says where each word is and what it means", () => {
    for (const harakat of [false, true]) {
      for (const p of dealt({}, { harakat }).slice(0, 50)) {
        expect(p.text).toBe(p.words.map((w) => (harakat ? w.w : strip(w.w))).join(" "));
        for (const w of p.words) {
          expect(strip(p.text.slice(w.at, w.at + w.len))).toBe(strip(w.w));
          expect(w.g).toBe(bank.words[rank.get(w.w)!]!.g);
        }
      }
    }
  });
});

describe("sentences", () => {
  it("stays on the topic, with the translation, vowelled or bare", () => {
    for (const topic of ["everyday", "news", "service"] as const) {
      for (const harakat of [false, true]) {
        for (const p of deal(12, { mode: "sentences", topic, harakat })) {
          const s = bank.sentences.find((x) => x.g === p.translation)!;
          expect(s.topic).toBe(topic);
          expect(p.text).toBe(harakat ? s.t : strip(s.t));
          expect(p.words.map((w) => strip(w.w))).toEqual(strip(s.t).match(/\p{L}+/gu));
        }
      }
    }
  });

  it("goes through the whole topic before repeating, then repeats the oldest first", () => {
    for (const topic of ["everyday", "news", "service"] as const) {
      const n = bank.sentences.filter((s) => s.topic === topic).length;
      const texts = deal(40, { mode: "sentences", topic }).map((p) => p.text);
      expect(new Set(texts.slice(0, n)).size).toBe(n);
      texts.forEach((t, i) => expect(texts.slice(Math.max(0, i - 2), i)).not.toContain(t));
    }
  });
});

describe("vowel marks on a line already dealt", () => {
  it.each(["words", "sentences", "own"] as const)("go on and off the same text in %s", (mode) => {
    const bare = nextPrompt(ask({ mode, own: [{ t: "هَذَا كِتَابِي.", g: null }] }), bank);
    const marked = withMarks(bare, true);
    expect(bare.text).not.toMatch(/[\u064B-\u0652]/);
    expect(marked.text).toMatch(/[\u064B-\u0652]/);
    expect(strip(marked.text)).toBe(bare.text);
    expect(marked.words.map((w) => marked.text.slice(w.at, w.at + w.len))).toEqual(bare.words.map((w) => w.w));
    expect(marked.words.map((w) => w.g)).toEqual(bare.words.map((w) => w.g));
    expect(withMarks(marked, false)).toEqual(bare);
  });
});

describe("own text", () => {
  const cut = (text: string, layout: Layout) => splitOwn(text, layout).map((l) => l.t);
  const words = (s: string) => strip(s).match(/\p{L}+/gu) ?? [];

  it("deals the lines in turn, round and round, and falls back when there are none", () => {
    const own = [{ t: "هَذَا كِتَابِي.", g: null }, { t: "أين قلمي؟", g: null }];
    const texts = [0, 1, 2].map((ownAt) => nextPrompt(ask({ mode: "own", own, ownAt }), bank));
    expect(texts.map((p) => p.text)).toEqual(["هذا كتابي.", "أين قلمي؟", "هذا كتابي."]);
    expect(texts[0]!.words).toEqual([{ w: "هَذَا", g: null, at: 0, len: 3 }, { w: "كِتَابِي", g: null, at: 4, len: 5 }]);
    expect(nextPrompt(ask({ mode: "own", own, harakat: true }), bank).text).toBe(own[0]!.t);
    expect(nextPrompt(ask({ mode: "own" }), bank).words.length).toBeGreaterThan(0);
  });

  it("drops what can't be typed and leaves clean lines on every layout", () => {
    const text = "قالت شبكة CNN الأمريكية ، يوم الاثنين،\u00A0إن “الاتفاق” (الجديد) سيوقَّع في ٢٠٢٤ 😀! \u200Fزوروا www.example.com/ar الآن\r\n\r\n-----\r\nماذا بعد ؟ لا أحد يعرف…";
    const arabic = words("قالت شبكة الأمريكية يوم الاثنين إن الاتفاق الجديد سيوقع في زوروا الآن ماذا بعد لا أحد يعرف");
    for (const layout of layoutList) {
      const lines = cut(text, layout);
      expect(lines.flatMap(words)).toEqual(arabic); // every Arabic word survives, in order
      for (const l of lines) {
        expect([...l].filter((c) => !strokeFor(layout, c)), l).toEqual([]);
        expect(l).not.toMatch(/ {2}|^ | $| [،.؟!]|--/);
        expect(strip(l).length).toBeLessThanOrEqual(42);
      }
    }
  });

  it("drops foreign words whole, and keeps the stop after them", () => {
    for (const layout of layoutList) {
      expect(cut("زوروا www.example.com/ar الآن", layout)).toEqual(["زوروا الآن"]);
      expect(cut("شبكة 5G سريعة", layout)).toEqual(["شبكة سريعة"]);
      expect(cut("شاهدت قناة CNN. ثم نمت.", layout)).toEqual(["شاهدت قناة. ثم نمت."]);
    }
  });

  it("uses the punctuation the layout has", () => {
    const text = "نعم, قال “هل كتبت الدرس?” ثم «نام»";
    expect(cut(text, mutawazin)).toEqual(['نعم، قال "هل كتبت الدرس؟" ثم «نام»']);
    expect(cut(text, arabic101)).toEqual(['نعم, قال "هل كتبت الدرس؟" ثم "نام"']);
  });

  it("reads letters in disguise", () => {
    const same = (text: string, plain: string) => layoutList.forEach((l) => expect(cut(text, l), l.id).toEqual([plain]));
    same("ﺍﻟﺴﻼﻡ ﻋﻠﻴﻜﻢ", "السلام عليكم"); // presentation forms, as PDFs give
    same("ﷲ", "الله");
    same("ٱلسَّلامُ", nfc("السَّلامُ"));
    same("کتاب عربی", "كتاب عربي"); // from a Persian keyboard
    same("ا\u0654ب", "أب"); // a separate hamza
    same("جمـــيل", "جميل");
    same("ٱلۡحَمۡدُ", "الْحَمْدُ"); // the Quran's own sukun
    same("كِتَاب \uFE76", "كِتَاب" + FATHA); // a mark cut loose from its letter
    same(FATHA + "كتاب", "كتاب"); // a mark with no letter to sit on
  });

  it("writes numbers with the digits the layout has", () => {
    expect(cut("عام 2024 نحو 3.5%", layoutById("mac"))).toEqual(["عام ٢٠٢٤ نحو ٣.٥٪"]);
    expect(cut("عام ٢٠٢٤ نحو ٣٫٥٪", arabic101)).toEqual(["عام 2024 نحو 3.5%"]);
    // Mutawazin can type both kinds, but 2 needs AltGr.
    for (const year of ["2026", "٢٠٢٦", "۲۰۲۶"]) {
      expect(layoutList.map((l) => cut(`عام ${year}`, l))).toEqual([["عام ٢٠٢٦"], ["عام 2026"], ["عام ٢٠٢٦"]]);
    }
    for (const digit of "0123456789") {
      for (const l of layoutList) expect(strokeFor(l, cut(digit, l)[0]!)!.altgr, `${digit} on ${l.id}`).toBe(false);
    }
    // Other letters behind AltGr stay as they were written.
    expect(["چ", "گ", "پ", "ڤ", "\u0670"].map((c) => strokeFor(mutawazin, c)!.altgr)).toEqual([true, true, true, true, true]);
    expect(cut("چنگال", mutawazin)).toEqual(["چنگال"]);
    expect([cut("هٰذَا", mutawazin), cut("هٰذَا", arabic101)]).toEqual([["هٰذَا"], ["هذَا"]]);
  });

  it("finds nothing in text with nothing to type", () => {
    for (const text of ["", " \n\n ", "Hello, world! 😀", "-----\n***"]) expect(cut(text, mutawazin)).toEqual([]);
  });

  it("breaks where sentences end, and otherwise evenly between words", () => {
    // 14 and 42 characters: the break comes at the end of a sentence or a row, though it leaves the lines uneven.
    const short = "سافرت إلى مصر";
    const full = "قابلت صديقي القديم في مطار القاهرة الدولي.";
    expect(cut(`${short}. ${full}`, mutawazin)).toEqual([`${short}.`, full]);
    expect(cut(`"${short}." ${full}`, mutawazin)).toEqual([`"${short}."`, full]);
    expect(cut(`${short}\n${full}`, mutawazin)).toEqual([short, full]);
    expect(cut("نعم. أعرف ذلك. شكرا.", mutawazin)).toEqual(["نعم. أعرف ذلك. شكرا."]);
    expect(cut("د. أحمد طبيب معروف في هذه المدينة الكبيرة منذ سنوات.", mutawazin)[0]).not.toBe("د.");
    const long = "اجتمع القائد مع الضباط صباح اليوم في مقر القيادة"; // 48
    expect(Math.min(...cut(long, mutawazin).map((l) => l.length))).toBeGreaterThan(18);
    expect(cut("كتاب\nقلم\nباب\nمدرسة", mutawazin)).toEqual(["كتاب قلم باب مدرسة"]); // a word list
  });

  it("measures a vowelled line by its letters, not its marks", () => {
    const t = bank.sentences.find((s) => s.g.startsWith("The city"))!.t;
    expect([strip(t).length < 42, t.length > 42]).toEqual([true, true]);
    expect(cut(t, mutawazin)).toEqual([t]);
  });

  it("copes with a very long paste and with text that has no spaces", () => {
    const sentence = "وصل الرئيس إلى القاهرة مساء أمس في زيارة رسمية تستمر يومين ";
    expect(cut(sentence.repeat(4000), mutawazin).flatMap(words).length).toBe(11 * 4000);
    expect(cut("ه".repeat(100), mutawazin).every((l) => l.length <= 42)).toBe(true);
  });

  it("takes a vocabulary list: each entry is a line with its meaning", () => {
    const list = "كِتَاب | book\nقلم|pen\n\nat home\tفي البيت\nCNN | news\n";
    expect(splitOwn(list, mutawazin)).toEqual([{ t: "كِتَاب", g: "book" }, { t: "قلم", g: "pen" }, { t: "في البيت", g: "at home" }]);
    const p = nextPrompt(ask({ mode: "own", own: splitOwn(list, mutawazin) }), bank);
    expect([p.text, p.translation]).toEqual(["كتاب", "book"]);
    // Ordinary text around it is still cut as text.
    expect(splitOwn("سطر أول\nسطر ثان\nقلم | pen\nسطر أخير", mutawazin)).toEqual([
      { t: "سطر أول سطر ثان", g: null }, { t: "قلم", g: "pen" }, { t: "سطر أخير", g: null },
    ]);
    expect(splitOwn("\tنص بعد مسافة جدولة", mutawazin)).toEqual([{ t: "نص بعد مسافة جدولة", g: null }]);
    // Lists come with numbers, blank cells and pronunciations as well.
    expect(splitOwn("1\tكتاب\tbook\n2 | pen | قلم\n3 | باب | | bāb | door | 7\n4 | بيت\n5 | house", mutawazin)).toEqual([
      { t: "كتاب", g: "book" }, { t: "قلم", g: "pen" }, { t: "باب", g: "bāb · door" }, { t: "بيت", g: null },
    ]);
  });
});

describe("practice with weak letters", () => {
  it("builds every line around them, from letters the learner has met", () => {
    for (const layout of layoutList) {
      const step = 12;
      const letters = layout.steps.slice(0, step + 1).flat().filter((c) => /\p{L}/u.test(c));
      const weak = letters.slice(5, 8);
      const memory = { ...practiced(letters.join("")), ...Object.fromEntries(weak.map((c) => [c, { hits: 30, slips: 12, ms: 900, acc: 0.6 }])) };
      const met = known(layout, step);
      for (const p of deal(20, { layout, mode: "weak", weak, progress: { step, memory } })) {
        expect([...p.text].filter((c) => c !== " " && !met.has(c)), p.text).toEqual([]);
        for (const c of weak) expect(p.text.split(c).length - 1, `${c} in ${p.text}`).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("brings vowel marks along only when a mark is what needs work", () => {
    const progress = { step: mutawazin.steps.length - 1, memory: practiced(mutawazin.steps.flat().join("")) };
    for (const p of deal(6, { mode: "weak", weak: ["ب", "ت"], progress })) expect([...p.text].some(isMark)).toBe(false);
    for (const p of deal(6, { mode: "weak", weak: [KASRA], progress })) expect(p.text).toContain(KASRA);
  });

  it("still gives a line when nothing is weak", () => {
    expect(nextPrompt(ask({ mode: "weak", weak: [] }), bank).text).not.toBe("");
  });
});
