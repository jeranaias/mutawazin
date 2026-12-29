/**
 * The files people install. Each is read back by a strict little parser and compared with the layout, every key at
 * every level. The key tables here come from the systems' own documentation, not from the script that writes the files.
 *
 * This cannot prove that Keyboard Layout Creator, macOS or a Linux desktop will take the files, or that people can pick
 * the layout and type with it afterwards. Only installing them shows that.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crc32 } from "node:zlib";
import { describe, expect, it } from "vitest";
import mutawazin from "../src/layouts/mutawazin.json";
import type { KeyDef } from "../src/types";

const file = (name: string) => readFileSync(join("public/downloads", name));

/**
 * Every key but the space bar, which each system treats in its own way. Where Shift has nothing of its own it types
 * the plain letter, as it does in the app. "" is a level that types nothing.
 */
const keys = Object.entries(mutawazin.keys as Record<string, KeyDef>)
  .filter(([code]) => code !== "Space")
  .map(([code, { base, shift = base, altgr = "", altgrShift = "" }]) => ({ code, base, shift, altgr, altgrShift }));

/** Windows and Linux both number the keys along each row. */
const ROWS = [
  "Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal",
  "KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight",
  "KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote",
  "KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash",
].map((row) => row.split(" "));

/** Control with these three keys has always typed a control character. */
const CONTROL: Record<string, string> = { BracketLeft: "\x1b", Backslash: "\x1c", BracketRight: "\x1d" };

describe("the files in public/downloads", () => {
  it("are what the script writes today", () => {
    const fresh = mkdtempSync(join(tmpdir(), "keyboard-files-"));
    try {
      execFileSync(process.execPath, ["scripts/keyboard-files.mjs", fresh]);
      const names = readdirSync(fresh);
      expect(readdirSync("public/downloads").sort()).toEqual([...names, "GPL-3.0.txt", "README.txt"].sort());
      for (const name of names) expect(file(name).equals(readFileSync(join(fresh, name))), name).toBe(true);
    } finally {
      rmSync(fresh, { recursive: true });
    }
  });

  it("are all in the README, which is plain ASCII", () => {
    const readme = file("README.txt").toString("latin1");
    expect(readme).toMatch(/^[\n\x20-\x7e]+$/);
    expect(readdirSync("public/downloads").filter((name) => name !== "README.txt" && !readme.includes(name))).toEqual([]);
  });
});

it("each say who designed the layout and how it is licensed", () => {
  const texts = {
    windows: file("mutawazin.klc").toString("utf16le"),
    mac: file("mutawazin.keylayout").toString("utf8"),
    bundle: file("mutawazin-mac.zip").toString("latin1"),
    linux: file("mutawazin.xkb").toString("utf8"),
    readme: file("README.txt").toString("utf8"),
    source: mutawazin.credit,
  };
  for (const [name, text] of Object.entries(texts)) expect([name, text.includes("Abd al-Rahman Latif"), /GNU (GPL|General Public License),? version 3/.test(text)]).toEqual([name, true, true]);
  expect(file("mutawazin-mac.zip").includes(file("GPL-3.0.txt"))).toBe(true);
});

describe("mutawazin.klc, for Windows", () => {
  const bytes = file("mutawazin.klc");
  const text = bytes.toString("utf16le");

  /** Each keyword and the lines that belong to it, without comments and blank lines. */
  const sections: [word: string, lines: string[]][] = [];
  for (const line of text.slice(1).split("\r\n").map((l) => l.replace(/\s*(\/\/|;).*$/, "")).filter(Boolean)) {
    const [, word, rest] = line.match(/^([A-Z_]{3,})\t?(.*)$/) ?? [];
    if (word) sections.push([word, rest ? [rest] : []]);
    else sections.at(-1)?.[1].push(line);
  }
  const section = (word: string) => sections.find(([w]) => w === word)![1];

  // Hardware scan codes (set 1), and the names winuser.h gives the keys that aren't letters or digits.
  const SCAN_CODES: Record<string, number> = { Backquote: 0x29, Backslash: 0x2b };
  ROWS.forEach((row, i) => row.forEach((code, n) => (SCAN_CODES[code] = [0x02, 0x10, 0x1e, 0x2c][i]! + n)));
  const VIRTUAL_KEYS: Record<string, string> = {
    Semicolon: "OEM_1", Slash: "OEM_2", Backquote: "OEM_3", BracketLeft: "OEM_4", Backslash: "OEM_5", BracketRight: "OEM_6", Quote: "OEM_7",
    Equal: "OEM_PLUS", Comma: "OEM_COMMA", Minus: "OEM_MINUS", Period: "OEM_PERIOD",
  };

  it("is put together like the files Keyboard Layout Creator saves", () => {
    expect(bytes.subarray(0, 2).toString("hex")).toBe("fffe");
    expect(text.slice(1)).toMatch(/^([\t\x20-\x7e]*\r\n)+$/);
    expect(sections.map(([word]) => word).join(" ")).toBe(
      "KBD COPYRIGHT COMPANY LOCALENAME LOCALEID VERSION ATTRIBUTES ALTGR SHIFTSTATE LAYOUT KEYNAME KEYNAME_EXT DESCRIPTIONS LANGUAGENAMES ENDKBD",
    );
    expect(section("KBD")).toEqual(['mutawazn\t"Mutawazin"']); // the first name can have 8 letters at most
    expect(section("LOCALENAME")).toEqual(['"ar-SA"']);
    expect(section("LOCALEID")).toEqual(['"00000401"']);
    expect(section("SHIFTSTATE")).toEqual(["0", "1", "2", "6", "7"]); // plain, Shift, Ctrl, AltGr, Shift + AltGr
  });

  it("types what the layout types on every key, and nothing else", () => {
    const rows = section("LAYOUT").map((line) => {
      const [, scan, key, cells] = line.match(/^([0-9a-f]{2})\t([A-Z0-9_]+)\t{1,2}0((?:\t(?:-1|[0-9a-f]{4})){5})$/)!;
      return [scan, key, ...cells!.slice(1).split("\t").map((c) => (c === "-1" ? "" : String.fromCharCode(parseInt(c, 16))))];
    });
    const expected = keys.map(({ code, base, shift, altgr, altgrShift }) => [
      SCAN_CODES[code]!.toString(16).padStart(2, "0"),
      VIRTUAL_KEYS[code] ?? code.replace(/^(Key|Digit)/, ""),
      ...[base, shift, CONTROL[code] ?? "", altgr, altgrShift],
    ]);
    expected.push(["39", "SPACE", " ", " ", " ", " ", " "]);
    expected.push(["53", "DECIMAL", ".", ".", "", "", ""]); // on the number pad; the tool refuses a layout without it
    expect(rows.sort()).toEqual(expected.sort());
  });
});

interface Tag {
  name: string;
  at: Record<string, string>;
  text: string;
  in: Tag[];
}

/** Reads the plain XML in the Mac files, and throws on anything else. */
function xml(source: string): Tag {
  const top: Tag = { name: "", at: {}, text: "", in: [] };
  const open = [top];
  const left = source
    .replace(/^<\?xml version="1\.[01]" encoding="UTF-8"\?>\n<!DOCTYPE [^<>]+>\n(<!--\n([^-]|-(?!-))+-->\n)?/, "")
    .replace(/<(\/?)(\w+)((?: \w+="(?:[^"<&]|&#x[0-9A-F]{4};)*")*)(\/?)>|[^<>&]+/g, (piece, end, name, attributes, empty) => {
      if (!name) open.at(-1)!.text += piece.trim();
      else if (end) {
        if (open.pop()!.name !== name) throw new Error(`</${name}> closes the wrong tag`);
      } else {
        const tag: Tag = { name, at: {}, text: "", in: [] };
        for (const [, key, value] of attributes.matchAll(/(\w+)="([^"]*)"/g)) {
          if (key in tag.at) throw new Error(`${key} is there twice in ${piece}`);
          tag.at[key] = value.replace(/&#x(....);/g, (_: string, hex: string) => String.fromCharCode(parseInt(hex, 16)));
        }
        open.at(-1)!.in.push(tag);
        if (!empty) open.push(tag);
      }
      return "";
    });
  if (left || open.length !== 1 || top.in.length !== 1) throw new Error(`not well-formed: ${left.slice(0, 80)}`);
  return top.in[0]!;
}

describe("mutawazin.keylayout, for Macs", () => {
  const keyboard = xml(file("mutawazin.keylayout").toString("utf8"));
  const [layouts, modifierMap, keyMapSet] = keyboard.in as [Tag, Tag, Tag];

  // The keys in the order of Apple's virtual key codes, 0 to 50 (Events.h). The gaps are Return, Tab, Space, Delete and
  // code 10, a key that only European keyboards have.
  const MAC_CODES = (
    "KeyA KeyS KeyD KeyF KeyH KeyG KeyZ KeyX KeyC KeyV _ KeyB KeyQ KeyW KeyE KeyR KeyY KeyT Digit1 Digit2 Digit3 Digit4 " +
    "Digit6 Digit5 Equal Digit9 Digit7 Minus Digit8 Digit0 BracketRight KeyO KeyU BracketLeft KeyI KeyP _ KeyL KeyJ Quote " +
    "KeyK Semicolon Backslash Comma Slash KeyN KeyM Period _ _ Backquote"
  ).split(" ");

  /** What the other keys send, whatever is held down. */
  const FIXED: Record<number, string> = {
    0x24: "\r", 0x30: "\t", 0x31: " ", 0x33: "\b", 0x35: "\x1b", // Return, Tab, Space, Delete, Escape
    0x7b: "\x1c", 0x7c: "\x1d", 0x7d: "\x1f", 0x7e: "\x1e", // the arrows: left, right, down, up
    0x72: "\x05", 0x73: "\x01", 0x74: "\x0b", 0x75: "\x7f", 0x77: "\x04", 0x79: "\x0c", // Help, Home, Page Up, Forward Delete, End, Page Down
    0x41: ".", 0x43: "*", 0x45: "+", 0x47: "\x1b", 0x4b: "/", 0x4c: "\x03", 0x4e: "-", 0x51: "=", // the number pad
  };
  [0x52, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59, 0x5b, 0x5c].forEach((code, digit) => (FIXED[code] = String(digit)));
  const F1_TO_F19 = [0x7a, 0x78, 0x63, 0x76, 0x60, 0x61, 0x62, 0x64, 0x65, 0x6d, 0x67, 0x6f, 0x69, 0x6b, 0x71, 0x6a, 0x40, 0x4f, 0x50];
  F1_TO_F19.forEach((code) => (FIXED[code] = "\x10"));

  /** The keys on a US English keyboard: plain, then with Shift. */
  const US: Record<string, string> = {
    Digit1: "1!", Digit2: "2@", Digit3: "3#", Digit4: "4$", Digit5: "5%", Digit6: "6^", Digit7: "7&", Digit8: "8*", Digit9: "9(", Digit0: "0)",
    Minus: "-_", Equal: "=+", BracketLeft: "[{", BracketRight: "]}", Backslash: "\\|", Semicolon: ";:", Quote: "'\"", Backquote: "`~",
    Comma: ",<", Period: ".>", Slash: "/?",
  };
  for (const letter of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") US["Key" + letter] = letter.toLowerCase() + letter;

  it("is one layout, put together the way Apple describes", () => {
    expect([keyboard.name, keyboard.at]).toEqual(["keyboard", { group: "126", id: "-27193", name: "Mutawazin", maxout: "1" }]);
    expect(keyboard.in.map((tag) => tag.name)).toEqual(["layouts", "modifierMap", "keyMapSet"]);
    expect(layouts.in.map((tag) => tag.at)).toEqual([{ first: "0", last: "0", modifiers: modifierMap.at.id, mapSet: keyMapSet.at.id }]);
    const numbers = ["0", "1", "2", "3", "4", "5", "6"];
    expect(modifierMap.in.map((tag) => tag.at.mapIndex)).toEqual(numbers);
    expect(keyMapSet.in.map((tag) => tag.at.index)).toEqual(numbers);
    for (const map of keyMapSet.in) expect(new Set(map.in.map((key) => key.at.code)).size, "no key twice").toBe(map.in.length);
  });

  it("types the right character on every key, whatever is held down, and nothing else", () => {
    const MODIFIERS = ["anyShift", "anyOption", "anyControl", "command", "caps"];
    for (let bits = 0; bits < 32; bits++) {
      const held = MODIFIERS.filter((_, i) => bits & (1 << i));
      const [withShift, withOption, withControl, withCommand] = MODIFIERS.map((m) => held.includes(m));

      // "x" has to be down, "x?" can be either way, and anything not mentioned has to be up.
      const maps = modifierMap.in.filter((select) =>
        select.in.some(({ at }) => {
          const words = at.keys!.split(" ");
          expect(words.filter((w) => !MODIFIERS.includes(w.replace("?", "")))).toEqual([]);
          return MODIFIERS.every((m) => words.includes(`${m}?`) || words.includes(m) === held.includes(m));
        }),
      );
      expect(maps.length, `key maps for ${held.join(" + ")}`).toBe(1);

      const expected = { ...FIXED };
      for (const { code, base, shift, altgr, altgrShift } of keys) {
        const latin = US[code]!;
        let char = withShift ? shift : base;
        if (withOption) char = withShift ? altgrShift : altgr;
        if (withCommand) char = latin[withShift ? 1 : 0]!;
        if (withControl) char = CONTROL[code] ?? (code === "Minus" ? "\x1f" : latin[0]!);
        if (withControl && code.startsWith("Key")) char = String.fromCharCode(latin.charCodeAt(1) - 64); // Control-A is 1
        if (char) expected[MAC_CODES.indexOf(code)] = char;
      }
      const typed = keyMapSet.in[Number(maps[0]!.at.mapIndex)]!.in.map((key) => [key.at.code, key.at.output]);
      expect(Object.fromEntries(typed), held.join(" + ")).toEqual(expected);
    }
  });
});

describe("mutawazin-mac.zip, which people install", () => {
  /** Reads an uncompressed zip, and checks every entry against the list at the end. */
  function unzip(zip: Buffer): Map<string, Buffer> {
    const files = new Map<string, Buffer>();
    const end = zip.length - 22;
    expect(zip.readUInt32LE(end)).toBe(0x06054b50);
    let entry = 0;
    let listed = zip.readUInt32LE(end + 16);
    for (let n = zip.readUInt16LE(end + 10); n > 0; n--) {
      expect([zip.readUInt32LE(entry), zip.readUInt32LE(listed), zip.readUInt32LE(listed + 42)]).toEqual([0x04034b50, 0x02014b50, entry]);
      expect(zip.subarray(entry + 4, entry + 30).equals(zip.subarray(listed + 6, listed + 32))).toBe(true);
      expect(zip.readUInt16LE(entry + 8), "not compressed").toBe(0);
      const dataAt = entry + 30 + zip.readUInt16LE(entry + 26);
      const name = zip.toString("utf8", entry + 30, dataAt);
      const data = zip.subarray(dataAt, dataAt + zip.readUInt32LE(entry + 22));
      expect(crc32(data), name).toBe(zip.readUInt32LE(entry + 14));
      expect(zip.toString("utf8", listed + 46, listed + 46 + name.length)).toBe(name);
      files.set(name, data);
      entry = dataAt + data.length;
      listed += 46 + name.length;
    }
    expect([entry, listed]).toEqual([zip.readUInt32LE(end + 16), end]);
    return files;
  }

  /** A property list's <dict>, which is a run of keys each followed by its value. */
  function read(dict: Tag): Record<string, unknown> {
    const found: Record<string, unknown> = {};
    for (let i = 0; i < dict.in.length; i += 2) {
      const [key, value] = dict.in.slice(i, i + 2) as [Tag, Tag];
      expect(key.name).toBe("key");
      found[key.text] = value.name === "dict" ? read(value) : value.text;
    }
    return found;
  }

  it("holds the same layout, in a bundle put together the way Apple describes", () => {
    const files = unzip(file("mutawazin-mac.zip"));
    const contents = "Mutawazin.bundle/Contents/";
    expect([...files.keys()].sort()).toEqual(
      ["Info.plist", "Resources/GPL-3.0.txt", "Resources/Mutawazin.keylayout", "Resources/en.lproj/InfoPlist.strings", "version.plist"].map((name) => contents + name),
    );
    expect(files.get(contents + "Resources/Mutawazin.keylayout")!.equals(file("mutawazin.keylayout"))).toBe(true);
    // macOS only takes a bundle with ".keyboardlayout." in its identifier, and looks for KLInfo_ and the layout's name.
    expect(read(xml(files.get(contents + "Info.plist")!.toString("utf8")).in[0]!)).toEqual({
      CFBundleIdentifier: "com.mutawazin.keyboardlayout.mutawazin",
      CFBundleName: "Mutawazin",
      CFBundleVersion: "1.0",
      NSHumanReadableCopyright: "(c) 2020 Abd al-Rahman Latif, GNU GPL version 3",
      KLInfo_Mutawazin: { TISInputSourceID: "com.mutawazin.keylayout.mutawazin", TISIntendedLanguage: "ar" },
    });
  });
});

describe("mutawazin.xkb, for Linux", () => {
  const XKB_NAMES: Record<string, string> = { Backquote: "TLDE", Backslash: "BKSL" };
  ROWS.forEach((row, i) => row.forEach((code, n) => (XKB_NAMES[code] = "A" + "EDCB"[i] + String(n + 1).padStart(2, "0"))));

  it("types what the layout types on every key, and nothing else", () => {
    const source = file("mutawazin.xkb").toString("latin1").replace(/\/\/.*/g, "");
    const [, body] = source.match(/^\s*default partial alphanumeric_keys\s+xkb_symbols "mutawazin" \{\s+(.*)\s\};\s*$/s)!;
    const [name, type, ...rest] = body!.split(/;\s+/);
    expect([name, type]).toEqual(['name[Group1]= "Arabic (Mutawazin)"', 'key.type[Group1]= "FOUR_LEVEL"']);
    expect(rest.pop()).toBe('include "level3(ralt_switch)"'); // makes right Alt pick the third level

    const rows = rest.map((statement) => {
      const [, key, symbols] = statement.match(/^key <([A-Z0-9]{4})> \{\[ ((?:(?:U[0-9A-F]{4}|NoSymbol)(?:, )?){4}) \]\}$/)!;
      return [key, ...symbols!.split(", ").map((s) => (s === "NoSymbol" ? "" : String.fromCharCode(parseInt(s.slice(1), 16))))];
    });
    // The space bar is left to the system, so that shortcuts such as Win+Space can switch layouts both ways.
    expect(rows.sort()).toEqual(keys.map(({ code, base, shift, altgr, altgrShift }) => [XKB_NAMES[code], base, shift, altgr, altgrShift]).sort());
  });
});
