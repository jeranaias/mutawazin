// Writes the files people install to type Mutawazin outside the app, from src/layouts/mutawazin.json:
//
//   node scripts/keyboard-files.mjs [folder]
//
// Run it after any change to that layout. The folder is public/downloads unless you name another.
//
// The layout is Abd al-Rahman Latif's and is shared under the GNU GPL 3, so these files are too.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { crc32 } from "node:zlib";

const root = join(import.meta.dirname, "..");
const layout = JSON.parse(readFileSync(join(root, "src/layouts/mutawazin.json"), "utf8")).keys;
const license = readFileSync(join(root, "public/downloads/GPL-3.0.txt"));

const COPYRIGHT = "(c) 2020 Abd al-Rahman Latif, GNU GPL version 3";
const ABOUT = [
  "Mutawazin, a balanced Arabic layout designed in 2020 by Abd al-Rahman Latif:",
  "https://github.com/orchard0/Mutawazin-Arabic-keyboard",
  "Shared under the GNU General Public License, version 3: https://www.gnu.org/licenses/gpl-3.0.html",
  "This file was made in December 2026 from the designer's picture and Linux file. Western digits were added.",
];

// The space bar is not in this table: it types a space whatever is held down.
const KEYS = `
  browser       Windows         Mac  XKB   US English
  Digit1        02  1           18   AE01  1  !
  Digit2        03  2           19   AE02  2  @
  Digit3        04  3           20   AE03  3  #
  Digit4        05  4           21   AE04  4  $
  Digit5        06  5           23   AE05  5  %
  Digit6        07  6           22   AE06  6  ^
  Digit7        08  7           26   AE07  7  &
  Digit8        09  8           28   AE08  8  *
  Digit9        0a  9           25   AE09  9  (
  Digit0        0b  0           29   AE10  0  )
  Minus         0c  OEM_MINUS   27   AE11  -  _
  Equal         0d  OEM_PLUS    24   AE12  =  +
  KeyQ          10  Q           12   AD01  q  Q
  KeyW          11  W           13   AD02  w  W
  KeyE          12  E           14   AD03  e  E
  KeyR          13  R           15   AD04  r  R
  KeyT          14  T           17   AD05  t  T
  KeyY          15  Y           16   AD06  y  Y
  KeyU          16  U           32   AD07  u  U
  KeyI          17  I           34   AD08  i  I
  KeyO          18  O           31   AD09  o  O
  KeyP          19  P           35   AD10  p  P
  BracketLeft   1a  OEM_4       33   AD11  [  {
  BracketRight  1b  OEM_6       30   AD12  ]  }
  KeyA          1e  A           0    AC01  a  A
  KeyS          1f  S           1    AC02  s  S
  KeyD          20  D           2    AC03  d  D
  KeyF          21  F           3    AC04  f  F
  KeyG          22  G           5    AC05  g  G
  KeyH          23  H           4    AC06  h  H
  KeyJ          24  J           38   AC07  j  J
  KeyK          25  K           40   AC08  k  K
  KeyL          26  L           37   AC09  l  L
  Semicolon     27  OEM_1       41   AC10  ;  :
  Quote         28  OEM_7       39   AC11  '  "
  Backquote     29  OEM_3       50   TLDE  \`  ~
  Backslash     2b  OEM_5       42   BKSL  \\  |
  KeyZ          2c  Z           6    AB01  z  Z
  KeyX          2d  X           7    AB02  x  X
  KeyC          2e  C           8    AB03  c  C
  KeyV          2f  V           9    AB04  v  V
  KeyB          30  B           11   AB05  b  B
  KeyN          31  N           45   AB06  n  N
  KeyM          32  M           46   AB07  m  M
  Comma         33  OEM_COMMA   43   AB08  ,  <
  Period        34  OEM_PERIOD  47   AB09  .  >
  Slash         35  OEM_2       44   AB10  /  ?`
  .split("\n")
  .slice(2)
  .map((line) => {
    const [code, scan, vk, mac, xkb, latin, latinShift] = line.trim().split(/\s+/);
    // Where Shift has nothing of its own it types the plain letter, as it does in the app.
    return { code, scan, vk, mac, xkb, latin, latinShift, shift: layout[code].base, ...layout[code] };
  });

const hex = (char) => char.codePointAt(0).toString(16).toUpperCase().padStart(4, "0");

// --- Windows: source for Microsoft Keyboard Layout Creator 1.4, written the way that program saves it.

// Microsoft's own layouts send these with Ctrl, and some old programs expect them.
const WINDOWS_CTRL = { BracketLeft: "\x1b", BracketRight: "\x1d", Backslash: "\x1c" };

// What Windows calls the keys, as in Microsoft's own English and Arabic layouts.
const KEY_NAMES =
  "01 Esc,0e Backspace,0f Tab,1c Enter,1d Ctrl,2a Shift,36 Right Shift,37 Num *,38 Alt,39 Space,3a Caps Lock," +
  "3b F1,3c F2,3d F3,3e F4,3f F5,40 F6,41 F7,42 F8,43 F9,44 F10,45 Pause,46 Scroll Lock,47 Num 7,48 Num 8,49 Num 9," +
  "4a Num -,4b Num 4,4c Num 5,4d Num 6,4e Num +,4f Num 1,50 Num 2,51 Num 3,52 Num 0,53 Num Del,54 Sys Req,57 F11," +
  "58 F12,7c F13,7d F14,7e F15,7f F16,80 F17,81 F18,82 F19,83 F20,84 F21,85 F22,86 F23,87 F24";
const EXTENDED_KEY_NAMES =
  "1c Num Enter,1d Right Ctrl,35 Num /,37 Prnt Scrn,38 Right Alt,45 Num Lock,46 Break,47 Home,48 Up,49 Page Up," +
  "4b Left,4d Right,4f End,50 Down,51 Page Down,52 Insert,53 Delete,54 <00>,56 Help,5b Left Windows,5c Right Windows," +
  "5d Application";

function klc() {
  const row = (scan, vk, chars, code) => {
    const cells = chars.map((char) => (char ? hex(char).toLowerCase() : "-1"));
    return [scan, vk.length < 7 ? `${vk}\t` : vk, "0", ...cells, "", `// ${code}`].join("\t");
  };
  const names = (list) =>
    list.split(",").map((entry) => {
      const name = entry.slice(3);
      return `${entry.slice(0, 2)}\t${name.includes(" ") ? `"${name}"` : name}`;
    });

  const lines = [
    `KBD\tmutawazn\t"Mutawazin"`, // the short name is the file name of the DLL: 8 characters at most
    ``,
    `COPYRIGHT\t"${COPYRIGHT}"`,
    ``,
    `COMPANY\t"Mutawazin"`,
    ``,
    `LOCALENAME\t"ar-SA"`,
    ``,
    `LOCALEID\t"00000401"`,
    ``,
    `VERSION\t1.0`,
    ``,
    `ATTRIBUTES`,
    `ALTGR`,
    ``,
    `SHIFTSTATE`,
    ``,
    `0\t//Column 4`,
    `1\t//Column 5 : Shft`,
    `2\t//Column 6 :       Ctrl`,
    `6\t//Column 7 :       Ctrl Alt`,
    `7\t//Column 8 : Shft  Ctrl Alt`,
    ``,
    `LAYOUT\t\t;an extra '@' at the end is a dead key`,
    ``,
    `//SC\tVK_\t\tCap\t0\t1\t2\t6\t7`,
    `//--\t----\t\t----\t----\t----\t----\t----\t----`,
    ``,
    ...KEYS.map(({ code, scan, vk, base, shift, altgr, altgrShift }) =>
      row(scan, vk, [base, shift, WINDOWS_CTRL[code], altgr, altgrShift], code),
    ),
    row("39", "SPACE", [" ", " ", " ", " ", " "], "Space"),
    row("53", "DECIMAL", [".", ".", undefined, undefined, undefined], "NumpadDecimal"), // refused without this one
    ``,
    `KEYNAME`,
    ``,
    ...names(KEY_NAMES),
    ``,
    `KEYNAME_EXT`,
    ``,
    ...names(EXTENDED_KEY_NAMES),
    ``,
    `DESCRIPTIONS`,
    ``,
    `0409\tMutawazin`,
    ``,
    `LANGUAGENAMES`,
    ``,
    `0409\tArabic (Saudi Arabia)`,
    ``,
    `ENDKBD`,
    ``,
  ];
  return Buffer.from("\ufeff" + lines.join("\r\n"), "utf16le");
}

// --- Mac: a keyboard layout in Apple's XML format (Technical Note TN2056).

// Keys that do the same whatever is held down. A Mac layout has to supply even Return and the arrows itself.
const MAC_FIXED = {
  36: "\r", 48: "\t", 49: " ", 51: "\b", 53: "\x1b", // Return, Tab, Space, Delete, Escape
  123: "\x1c", 124: "\x1d", 125: "\x1f", 126: "\x1e", // left, right, down, up
  114: "\x05", 115: "\x01", 119: "\x04", 116: "\x0b", 121: "\x0c", 117: "\x7f", // Help, Home, End, Page Up, Page Down, Forward Delete
  82: "0", 83: "1", 84: "2", 85: "3", 86: "4", 87: "5", 88: "6", 89: "7", 91: "8", 92: "9", // number pad
  65: ".", 67: "*", 69: "+", 75: "/", 78: "-", 81: "=", 71: "\x1b", 76: "\x03",
};
const F1_TO_F19 = [122, 120, 99, 118, 96, 97, 98, 100, 101, 109, 103, 111, 105, 107, 113, 106, 64, 79, 80];
for (const key of F1_TO_F19) MAC_FIXED[key] = "\x10";

function keylayout() {
  // Command and Control go by the English letter, so that shortcuts such as Cmd+C keep working.
  const control = (latin) => {
    if (latin === "-") return "\x1f";
    return /[a-z[\\\]]/.test(latin) ? String.fromCharCode(latin.charCodeAt(0) & 31) : latin;
  };
  // Caps Lock changes nothing: Arabic has no capitals.
  const levels = [
    ["caps?", (key) => key.base],
    ["anyShift caps?", (key) => key.shift],
    ["anyOption caps?", (key) => key.altgr],
    ["anyShift anyOption caps?", (key) => key.altgrShift],
    ["anyOption? command caps?", (key) => key.latin],
    ["anyShift anyOption? command caps?", (key) => key.latinShift],
    ["anyShift? anyOption? anyControl command? caps?", (key) => control(key.latin)],
  ];
  const keyMap = ([, typed], index) => {
    const outputs = { ...MAC_FIXED };
    for (const key of KEYS) if (typed(key)) outputs[key.mac] = typed(key);
    // Numbers, because XML allows control characters in no other form, and a vowel mark would sit on the quote before it.
    const keys = Object.entries(outputs).map(([code, char]) => `      <key code="${code}" output="&#x${hex(char)};"/>`);
    return [`    <keyMap index="${index}">`, ...keys, `    </keyMap>`];
  };

  return [
    `<?xml version="1.1" encoding="UTF-8"?>`,
    `<!DOCTYPE keyboard SYSTEM "file://localhost/System/Library/DTDs/KeyboardLayout.dtd">`,
    `<!--`,
    ...ABOUT,
    `-->`,
    `<keyboard group="126" id="-27193" name="Mutawazin" maxout="1">`,
    `  <layouts>`,
    `    <layout first="0" last="0" modifiers="modifiers" mapSet="keys"/>`,
    `  </layouts>`,
    `  <modifierMap id="modifiers" defaultIndex="0">`,
    ...levels.flatMap(([held], index) => [
      `    <keyMapSelect mapIndex="${index}">`,
      `      <modifier keys="${held}"/>`,
      `    </keyMapSelect>`,
    ]),
    `  </modifierMap>`,
    `  <keyMapSet id="keys">`,
    ...levels.flatMap(keyMap),
    `  </keyMapSet>`,
    `</keyboard>`,
    ``,
  ].join("\n");
}

// People report that macOS 26 no longer offers a layout on its own, only one inside a bundle, so this is what to install.
function macBundle() {
  const plist = (...entries) =>
    [
      `<?xml version="1.0" encoding="UTF-8"?>`,
      `<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">`,
      `<plist version="1.0">`,
      `<dict>`,
      ...entries,
      `</dict>`,
      `</plist>`,
      ``,
    ].join("\n");
  const entry = (key, value) => `<key>${key}</key><string>${value}</string>`;

  return zip({
    // macOS looks for ".keyboardlayout." in the identifier, and for KLInfo_ and the name of the layout.
    "Mutawazin.bundle/Contents/Info.plist": plist(
      entry("CFBundleIdentifier", "com.mutawazin.keyboardlayout.mutawazin"),
      entry("CFBundleName", "Mutawazin"),
      entry("CFBundleVersion", "1.0"),
      entry("NSHumanReadableCopyright", COPYRIGHT),
      `<key>KLInfo_Mutawazin</key>`,
      `<dict>`,
      entry("TISInputSourceID", "com.mutawazin.keylayout.mutawazin"),
      entry("TISIntendedLanguage", "ar"),
      `</dict>`,
    ),
    "Mutawazin.bundle/Contents/version.plist": plist(
      entry("BuildVersion", "1"),
      entry("ProjectName", "Mutawazin"),
      entry("SourceVersion", "1.0"),
    ),
    "Mutawazin.bundle/Contents/Resources/GPL-3.0.txt": license,
    "Mutawazin.bundle/Contents/Resources/Mutawazin.keylayout": keylayout(),
    "Mutawazin.bundle/Contents/Resources/en.lproj/InfoPlist.strings": Buffer.from(`\ufeff"Mutawazin" = "Mutawazin";\n`, "utf16le"),
  });
}

/** An uncompressed zip with every file dated 1 January 1980, so the same layout always gives the same bytes. */
function zip(files) {
  const numbers = (...fields) =>
    Buffer.concat(
      fields.map(([size, value]) => {
        const field = Buffer.alloc(size);
        field.writeUIntLE(value, 0, size);
        return field;
      }),
    );
  const entries = [];
  const listing = [];
  let at = 0;
  for (const [path, content] of Object.entries(files)) {
    const name = Buffer.from(path);
    const data = Buffer.from(content);
    // Version, flags, method, time, date, checksum, packed size, size, length of the name and of the extra field.
    const about = numbers([2, 20], [2, 0], [2, 0], [2, 0], [2, 0x21], [4, crc32(data)], [4, data.length], [4, data.length], [2, name.length], [2, 0]);
    const entry = Buffer.concat([numbers([4, 0x04034b50]), about, name, data]);
    entries.push(entry);
    // Made by, then the same again, then comment length, disk, attributes inside and out, and where the entry starts.
    listing.push(numbers([4, 0x02014b50], [2, 20]), about, numbers([2, 0], [2, 0], [2, 0], [4, 0], [4, at]), name);
    at += entry.length;
  }
  const size = Buffer.concat(listing).length;
  const end = numbers([4, 0x06054b50], [2, 0], [2, 0], [2, entries.length], [2, entries.length], [4, size], [4, at], [2, 0]);
  return Buffer.concat([...entries, ...listing, end]);
}

// --- Linux: an XKB symbols file.

function xkb() {
  const symbol = (char) => (char ? `U${hex(char)}` : "NoSymbol");
  const row = ({ code, xkb, base, shift, altgr, altgrShift }) =>
    `    key <${xkb}> {[ ${[base, shift, altgr, altgrShift].map(symbol).join(", ")} ]};  // ${code}`;

  return [
    ...ABOUT.map((line) => `// ${line}`),
    `//`,
    `// For each key: plain, Shift, AltGr, Shift and AltGr.`,
    `default partial alphanumeric_keys`,
    `xkb_symbols "mutawazin" {`,
    ``,
    `    name[Group1]= "Arabic (Mutawazin)";`,
    ``,
    `    key.type[Group1]= "FOUR_LEVEL";`,
    ``,
    // No line for the space bar, which types a space already. With one, Win+Space switches to this layout but not back.
    ...KEYS.map(row),
    ``,
    `    include "level3(ralt_switch)"`,
    `};`,
    ``,
  ].join("\n");
}

const folder = process.argv[2] ?? join(root, "public/downloads");
mkdirSync(folder, { recursive: true });
writeFileSync(join(folder, "mutawazin.klc"), klc());
writeFileSync(join(folder, "mutawazin.keylayout"), keylayout());
writeFileSync(join(folder, "mutawazin-mac.zip"), macBundle());
writeFileSync(join(folder, "mutawazin.xkb"), xkb());
