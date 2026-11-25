"""
What pixel designs (room coins and profile frames) are drawn on and with: frame sizes and
palettes (FRONTEND.md section 10, STYLES.md section 9).

Everyone has the free frame size and the default palette. 🔵 V2: the store sells bigger frames
and more palettes. Who may use what is decided in one place, `services.drawing_kit_of`, so the
designers, the checks, the AI and the admin review already work with any size and any palette.
"""

from dataclasses import dataclass

# Frames are square, so 8 means 8×8 pixels.
FREE_FRAME_SIZE = 8

# The sizes a saved design can have at all, for the database and the request limits. Coins drawn
# before frames were 8×8 stay 6×6 until their owner edits them. The biggest one still fits in
# the smallest icon of the app (STYLES.md section 7).
SMALLEST_FRAME_SIZE = 6
BIGGEST_FRAME_SIZE = 16


@dataclass(frozen=True)
class PaletteColor:
    name: str
    # "#RRGGBB" in upper case, like the saved pixels.
    hex: str


@dataclass(frozen=True)
class Palette:
    id: str
    name: str
    # In the order the designer shows them.
    colors: tuple[PaletteColor, ...]


@dataclass(frozen=True)
class DrawingKit:
    """The frame sizes and palettes one player may draw with."""

    sizes: tuple[int, ...]
    palettes: tuple[Palette, ...]

    @property
    def allowed_colors(self) -> frozenset[str]:
        """Every color of every palette in the kit. A design may mix them."""
        return frozenset(color.hex for palette in self.palettes for color in palette.colors)


# The 12 main pastels, Ink (for outlines) and White. A see-through pixel (the eraser) is `None`.
DEFAULT_PALETTE = Palette(
    id="default",
    name="Pastel",
    colors=(
        PaletteColor("Grape", "#A888B5"),
        PaletteColor("Bubblegum", "#EFB6C8"),
        PaletteColor("Fog", "#B3C8CF"),
        PaletteColor("Mint", "#D0E8C5"),
        PaletteColor("Peach", "#FDDBBB"),
        PaletteColor("Blush", "#FFE3E3"),
        PaletteColor("Sky", "#A2D2DF"),
        PaletteColor("Lavender", "#E5D9F2"),
        PaletteColor("Rose", "#FFC6C6"),
        PaletteColor("Latte", "#F3D7CA"),
        PaletteColor("Seafoam", "#BED7DC"),
        PaletteColor("Lemon", "#F1EF99"),
        PaletteColor("Ink", "#2E2440"),
        PaletteColor("White", "#FFFFFF"),
    ),
)
