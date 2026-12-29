"""Draw the PNG icons phones need from the same shapes as public/icon.svg. Needs Pillow.

    python scripts/icons.py
"""
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "public"
NIGHT = "#0d0f17"
STOPS = [(0, (232, 165, 70)), (0.45, (27, 174, 129)), (1, (11, 163, 217))]
SMOOTH = 4  # draw large, then shrink


def bend(p0, p1, p2, steps=40):
    for i in range(steps + 1):
        t = i / steps
        yield tuple((1 - t) ** 2 * p0[k] + 2 * t * (1 - t) * p1[k] + t * t * p2[k] for k in (0, 1))


STROKES = [
    [(12, 48), *bend((16, 12), (18, 8), (20, 10)), (20, 38)],
    [*bend((20, 38), (28, 50), (32, 44)), *bend((32, 44), (36, 50), (44, 38))],
    [(44, 38), *bend((44, 10), (46, 8), (48, 12)), (52, 48)],
]


def color(t):
    """The gradient from the top left corner (0) to the bottom right (1)."""
    t = min(1, max(0, t))
    (a, low), (b, high) = next(pair for pair in zip(STOPS, STOPS[1:]) if t <= pair[1][0])
    return tuple(round(x + (y - x) * (t - a) / (b - a)) for x, y in zip(low, high))


gradient = Image.new("RGB", (64, 64))
gradient.putdata([color((x + y - 16) / 96) for y in range(64) for x in range(64)])

for size in (180, 192, 512):
    big = size * SMOOTH
    k = big / 64

    def place(p):
        return ((5.8 + 0.82 * p[0]) * k, (5.4 + 0.82 * p[1]) * k)

    mask = Image.new("L", (big, big))
    draw = ImageDraw.Draw(mask)

    def dot(p, width):
        (x, y), r = place(p), 0.82 * k * width / 2
        draw.ellipse([x - r, y - r, x + r, y + r], fill=255)

    for stroke in STROKES:
        draw.line([place(p) for p in stroke], fill=255, width=round(0.82 * k * 5.4))
        for p in stroke:
            dot(p, 5.4)
    dot((20, 53), 6.4)
    dot((44, 53), 6.4)

    image = Image.new("RGB", (big, big), NIGHT)
    image.paste(gradient.resize((big, big), Image.BICUBIC), mask=mask)
    image.resize((size, size), Image.LANCZOS).save(OUT / f"icon-{size}.png", optimize=True)
    print(f"icon-{size}.png")
