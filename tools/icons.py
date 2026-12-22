"""Draws all plugin icons as pixel art: `uv run --with pillow tools/icons.py`."""

from pathlib import Path

from PIL import Image, ImageDraw

IMGS = Path(__file__).parent.parent / "at.retroverse.nestrisltm.sdPlugin" / "imgs"
HEART = """
..OO...OO..
.ORRO.ORRO.
ORWRRORRRRO
ORRRRRRRRRO
ORRRRRRRRRO
.ORRRRRRRO.
..ORRRRRO..
...ORRRO...
....ORO....
.....O.....
""".split()
NEXT = """
#....#..##
##...##.##
###..#####
####.#####
##########
####.#####
###..#####
##...##.##
#....#..##
""".split()
RESET = """
...####.#
..#....##
.#....###
#........
#........
#.......#
.#.....#.
..#...#..
...###...
""".split()
AUTO = """
..#####..
.#.....#.
#...#...#
#...#...#
#...###.#
#.......#
#.......#
.#.....#.
..#####..
""".split()
ONE = """
...###...
..#####..
..#####..
...###...
.#######.
#########
#########
""".split()
TWO = """
.##.....##.
####...####
.##.....##.
####...####
####...####
""".split()
FOUR = """
####.####
####.####
####.####
.........
####.####
####.####
####.####
""".split()
SCENE = """
##########
#........#
#..##....#
#..####..#
#..####..#
#..##....#
#........#
##########
""".split()
COLOR = {"O": "#5c0b18", "R": "#e8203a", "W": "#ffe8ea", "#": "#f1f5f9"}


def draw(shape: list[str], size: int, fill: float, mono: bool) -> Image.Image:
    # White on transparent for the action list, in colour on the key background.
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0) if mono else "#0b0f1e")
    pen = ImageDraw.Draw(img)
    w, h = len(shape[0]), len(shape)
    px = max(1, int(size * fill / max(w, h)))
    left, top = (size - w * px) // 2, (size - h * px) // 2
    for y, row in enumerate(shape):
        for x, c in enumerate(row):
            if c != ".":
                x0, y0 = left + x * px, top + y * px
                box = (x0, y0, x0 + px - 1, y0 + px - 1)
                pen.rectangle(box, fill="#ffffff" if mono else COLOR[c])
    return img


def save(name: str, shape: list[str], size: int, fill: float, mono: bool) -> None:
    for suffix, factor in (("", 1), ("@2x", 2)):
        path = IMGS / f"{name}{suffix}.png"
        path.parent.mkdir(parents=True, exist_ok=True)
        draw(shape, size * factor, fill, mono).save(path)


ACTIONS = {"hearts": HEART, "next-round": NEXT, "reset-slot": RESET, "round-mode": AUTO,
           "obs-player": ONE, "obs-duel": TWO, "obs-four": FOUR, "obs-scene": SCENE}
for action, shape in ACTIONS.items():
    save(f"actions/{action}", shape, 20, 1.0, mono=True)
    save(f"actions/{action}-key", shape, 72, 0.7, mono=False)
save("plugin/category-icon", HEART, 28, 1.0, mono=True)
save("plugin/marketplace", HEART, 256, 0.8, mono=False)
