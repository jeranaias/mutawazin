"""Cut the two typefaces down to what the app uses.

    python scripts/fonts.py <folder with the originals>

Originals, both SIL Open Font License 1.1:
    ScheherazadeNew-Regular.ttf         github.com/google/fonts, ofl/scheherazadenew
    rubik-latin-wght-normal.woff2       npm pack @fontsource-variable/rubik (6.0.0), package/files
    rubik-arabic-wght-normal.woff2

The OFL lets us ship modified copies but not under a reserved name, so the cut versions are
renamed. Needs fonttools and brotli.
"""
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent.parent / "public" / "fonts"

ARABIC = [*range(0x0621, 0x063B), *range(0x0640, 0x0656), 0x0670, *range(0x0660, 0x066D),
          0x060C, 0x061B, 0x061F, 0x067E, 0x0686, 0x06A4, 0x06A9, 0x06AF]
# A circle to show vowel marks on, which Rubik doesn't have.
CIRCLE = [0x25CC]
# Digits and signs the Arabic layouts can type.
SIGNS = [*range(0x20, 0x41), *range(0x5B, 0x61), *range(0x7B, 0x7F), 0xAB, 0xBB, 0xD7, 0xF7, 0x2018, 0x2019, 0x201C, 0x201D, 0x2039, 0x203A]
LATIN = [*range(0x41, 0x5B), *range(0x61, 0x7B), 0xA0, 0xB7, *range(0xE0, 0x100), 0x2013, 0x2014, 0x2026]

JOBS = [
    # The practice text. Shaped by HarfBuzz in the page, which reads TrueType, not WOFF2.
    ("ScheherazadeNew-Regular.ttf", "naskh.ttf", "Mutawazin Naskh", ARABIC + CIRCLE + SIGNS, None),
    # Keys and interface, every weight from 400 to 700.
    ("rubik-latin-wght-normal.woff2", "sans-latin.woff2", "Mutawazin Sans", SIGNS + LATIN, "woff2"),
    ("rubik-arabic-wght-normal.woff2", "sans-arabic.woff2", "Mutawazin Sans", ARABIC, "woff2"),
]

for source, target, family, unicodes, flavor in JOBS:
    options = subset.Options()
    options.layout_features = ["ccmp", "isol", "init", "medi", "fina", "rlig", "liga", "calt", "mark", "mkmk", "kern", "curs", "locl", "rclt"]
    options.name_IDs = [0, 1, 2, 4, 6, 13, 14]
    options.notdef_outline = True
    options.hinting = False
    options.flavor = flavor
    font = TTFont(SRC / source)
    have = set(font.getBestCmap())
    cutter = subset.Subsetter(options)
    cutter.populate(unicodes=[u for u in unicodes if u in have])
    cutter.subset(font)
    if "fvar" in font:
        font = instancer.instantiateVariableFont(font, {"wght": (400, 400, 700)})
    for record in font["name"].names:
        if record.nameID in (1, 4):
            record.string = family
        elif record.nameID == 6:
            record.string = family.replace(" ", "")
    font.flavor = flavor
    OUT.mkdir(parents=True, exist_ok=True)
    font.save(OUT / target)
    missing = sorted({u for u in unicodes if u not in have})
    print(f"{target}: {(OUT / target).stat().st_size / 1024:.0f} KB, {len(font.getGlyphOrder())} glyphs",
          "missing " + " ".join(f"{u:04X}" for u in missing) if missing else "")
