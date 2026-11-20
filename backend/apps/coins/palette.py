"""
The default coin designer palette (STYLES.md section 9).

The 12 main pastels, Ink (for outlines) and White. `None` in a design means a
transparent pixel (the eraser). The server only accepts these colors.
"""

DEFAULT_PALETTE_ID = "default"

# Name → color, in the order the designer shows them.
DEFAULT_PALETTE_COLORS: dict[str, str] = {
    "Grape": "#A888B5",
    "Bubblegum": "#EFB6C8",
    "Fog": "#B3C8CF",
    "Mint": "#D0E8C5",
    "Peach": "#FDDBBB",
    "Blush": "#FFE3E3",
    "Sky": "#A2D2DF",
    "Lavender": "#E5D9F2",
    "Rose": "#FFC6C6",
    "Latte": "#F3D7CA",
    "Seafoam": "#BED7DC",
    "Lemon": "#F1EF99",
    "Ink": "#2E2440",
    "White": "#FFFFFF",
}

ALLOWED_COIN_COLORS = frozenset(DEFAULT_PALETTE_COLORS.values())

# The background the coin checker image is drawn on (STYLES.md "Cream").
CREAM_BACKGROUND = "#FFF9F5"
