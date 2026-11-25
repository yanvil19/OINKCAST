"""
Draws the site's icons from the pixel piggy's face (STYLES.md section 8): the browser tab icons
and the one phones use on their home screen.

The piggy is Ink on a Page square in both themes, so it shows on light and dark tab bars.
Keep the face in sync with the happy one in frontend/src/components/PiggyFace.tsx.

Run from the repository root (pure Python, no packages needed):
    python scripts/make_site_icons.py
"""

import struct
import zlib
from pathlib import Path

PUBLIC_FOLDER = Path(__file__).resolve().parent.parent / "frontend/public"

PIGGY_FACE = [
    "..##......##..",
    ".###......###.",
    ".############.",
    "##.########.##",
    "#.#.######.#.#",
    "##############",
    "#####....#####",
    "####.#..#.####",
    "####.#..#.####",
    "#####....#####",
    ".############.",
    "...########...",
]

INK = (10, 10, 10)
PAGE = (255, 255, 255)

# The tab icon is 16 art pixels wide: the 14 pixel face and 1 pixel around it.
TAB_GRID = 16
TAB_PNG_SCALE = 3
# iPhones round the corners off and fill the whole square, so the face gets more room around it.
HOME_SCREEN_GRID = 20
HOME_SCREEN_SCALE = 9


def place_face_in_square(grid_size: int) -> list[list[bool]]:
    """The face in the middle of an empty square. True is an Ink pixel."""
    square = [[False] * grid_size for _ in range(grid_size)]
    left = (grid_size - len(PIGGY_FACE[0])) // 2
    top = (grid_size - len(PIGGY_FACE)) // 2
    for row_number, row in enumerate(PIGGY_FACE):
        for column_number, character in enumerate(row):
            square[top + row_number][left + column_number] = character == "#"
    return square


def hex_color(color: tuple[int, int, int]) -> str:
    return "#{:02x}{:02x}{:02x}".format(*color)


def make_svg(square: list[list[bool]]) -> str:
    """One rectangle per run of Ink pixels in a row. No style tag: the site's CSP has no inline styles."""
    size = len(square)
    lines = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" shape-rendering="crispEdges">',
        f'  <rect width="{size}" height="{size}" rx="2" fill="{hex_color(PAGE)}"/>',
    ]
    for y, row in enumerate(square):
        x = 0
        while x < size:
            if not row[x]:
                x += 1
                continue
            run_start = x
            while x < size and row[x]:
                x += 1
            run_length = x - run_start
            lines.append(
                f'  <rect x="{run_start}" y="{y}" width="{run_length}" height="1" fill="{hex_color(INK)}"/>'
            )
    lines.append("</svg>")
    return "\n".join(lines) + "\n"


def png_chunk(name: bytes, data: bytes) -> bytes:
    checksum = zlib.crc32(name + data)
    return struct.pack(">I", len(data)) + name + data + struct.pack(">I", checksum)


def make_png(square: list[list[bool]], scale: int) -> bytes:
    """A plain RGB picture. Phones show a black background behind see-through pixels, so it has none."""
    side = len(square) * scale
    picture_rows = bytearray()
    for row in square:
        pixels = b"".join(bytes(INK if is_ink else PAGE) * scale for is_ink in row)
        # Every PNG row starts with its filter type. 0 is "no filter".
        picture_rows += (b"\x00" + pixels) * scale

    eight_bit_rgb = struct.pack(">IIBBBBB", side, side, 8, 2, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + png_chunk(b"IHDR", eight_bit_rgb)
        + png_chunk(b"IDAT", zlib.compress(bytes(picture_rows), 9))
        + png_chunk(b"IEND", b"")
    )


def main() -> None:
    tab_square = place_face_in_square(TAB_GRID)
    home_screen_square = place_face_in_square(HOME_SCREEN_GRID)

    (PUBLIC_FOLDER / "favicon.svg").write_text(make_svg(tab_square), encoding="utf-8", newline="\n")
    (PUBLIC_FOLDER / "favicon.png").write_bytes(make_png(tab_square, TAB_PNG_SCALE))
    (PUBLIC_FOLDER / "apple-touch-icon.png").write_bytes(make_png(home_screen_square, HOME_SCREEN_SCALE))


if __name__ == "__main__":
    main()
