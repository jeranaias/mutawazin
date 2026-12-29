"""Measure the layouts on real Arabic and write src/data/measurements.json.

    pip install wordfreq
    python scripts/measure.py <a fully vowelled text file>

Every figure on the "Why Mutawazin" page comes from this file. Words and their
frequencies are from wordfreq (Robyn Speer, data CC BY-SA 4.0). The published figures
use 2,500 lines of the Tashkeela corpus as the second text, once without its vowel
marks and once with them. Fingers follow the standard touch-typing columns.
"""
import collections
import json
import math
import re
import sys
from pathlib import Path

import wordfreq

if len(sys.argv) != 2:
    sys.exit(__doc__)

ROOT = Path(__file__).resolve().parent.parent
ARABIC = re.compile(r"^[ء-ي]+$")
LAM_ALEF = ("لا", "لأ", "لإ", "لآ")

ROWS = {
    "number": (0, "Backquote Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal"),
    "top": (1.5, "KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight Backslash"),
    "home": (1.75, "KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote"),
    "bottom": (2.25, "KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash"),
}
FINGERS = {
    "L4": "Backquote Digit1 KeyQ KeyA KeyZ", "L3": "Digit2 KeyW KeyS KeyX", "L2": "Digit3 KeyE KeyD KeyC",
    "L1": "Digit4 Digit5 KeyR KeyT KeyF KeyG KeyV KeyB", "R1": "Digit6 Digit7 KeyY KeyU KeyH KeyJ KeyN KeyM",
    "R2": "Digit8 KeyI KeyK Comma", "R3": "Digit9 KeyO KeyL Period",
    "R4": "Digit0 Minus Equal KeyP BracketLeft BracketRight Backslash Semicolon Quote Slash",
}
HOME = {"L4": "KeyA", "L3": "KeyS", "L2": "KeyD", "L1": "KeyF", "R1": "KeyJ", "R2": "KeyK", "R3": "KeyL", "R4": "Semicolon"}

place = {code: (offset + i, y) for y, (offset, codes) in enumerate(ROWS.values()) for i, code in enumerate(codes.split())}
row_of = {code: row for row, (_, codes) in ROWS.items() for code in codes.split()}
finger_of = {code: finger for finger, codes in FINGERS.items() for code in codes.split()}


def table(layout):
    typed = {}
    for level in ("base", "shift"):
        for code, key in layout["keys"].items():
            if key.get(level) and code in place:
                typed.setdefault(key[level], (code, level == "shift"))
    return typed


def strokes(word, typed):
    """Key presses for a word, using a single لا key where the layout has one."""
    out, i = [], 0
    while i < len(word):
        pair = word[i:i + 2]
        unit = pair if pair in LAM_ALEF and pair in typed else word[i]
        out.append(typed[unit])
        i += len(unit)
    return out


def measure(layout, words):
    typed = table(layout)
    count = collections.Counter()
    for word, weight in words:
        keys = strokes(word, typed)
        count["letters"] += weight * len(word)
        for code, shift in keys:
            finger = finger_of[code]
            count["presses"] += weight
            count["shift"] += weight * shift
            count[finger[0]] += weight
            count["little"] += weight * (finger[1] == "4")
            count[row_of[code]] += weight
            count["resting"] += weight * (code == HOME[finger] and not shift)
            count["travel"] += weight * math.dist(place[code], place[HOME[finger]])
        for (a, _), (b, _) in zip(keys, keys[1:]):
            count["repeats"] += weight * (a != b and finger_of[a] == finger_of[b])
    share = lambda key: round(100 * count[key] / count["presses"], 1)
    each = lambda key: round(100 * count[key] / count["letters"], 1)  # so that a two-letter key saves no one a step
    return {
        "left": share("L"), "right": share("R"), "homeRow": share("home"), "resting": share("resting"),
        "shift": share("shift"), "little": share("little"), "repeats": each("repeats"), "travel": each("travel"),
    }

layouts = [json.loads(p.read_text(encoding="utf-8")) for p in sorted((ROOT / "src/layouts").glob("*.json"))]
words = [(w, wordfreq.word_frequency(w, "ar")) for w in wordfreq.top_n_list("ar", 60000) if ARABIC.match(w)]

# Running text: once without its vowel marks, and once with them.
text = re.sub("[\u0670\u0640]", "", Path(sys.argv[1]).read_text(encoding="utf-8"))
count_words = lambda pattern, t: list(collections.Counter(re.findall(pattern, t)).items())
bare = count_words("[\u0621-\u064A]+", re.sub("[\u064B-\u0652]", "", text))
marked = count_words("[\u0621-\u064A][\u0621-\u0652]*", text)

result = {
    "words": len(words),
    "coverage": round(100 * sum(weight for _, weight in words)),
    "layouts": {l["id"]: measure(l, words) for l in layouts},
    "second": {
        "words": sum(n for _, n in bare),
        "layouts": {l["id"]: measure(l, bare) for l in layouts},
        "vowelled": {l["id"]: measure(l, marked) for l in layouts},
    },
}
(ROOT / "src/data/measurements.json").write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
for name, group in [("words", result["layouts"]), ("second", result["second"]["layouts"]), ("vowelled", result["second"]["vowelled"])]:
    for id, m in group.items():
        print(name.ljust(9), id.ljust(10), m)
