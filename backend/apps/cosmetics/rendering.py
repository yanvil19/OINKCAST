"""
Drawing a pixel design as a PNG for the AI design checker (BACKEND.md section 7): the design
twice, side by side, on a light and on a dark background. Each pixel is scaled up 32×.
"""

from io import BytesIO

from PIL import Image, ImageDraw

PIXEL_SCALE = 32

# A light background, and the dark theme's Page. Players use both themes, and a design can hide
# on either one (STYLES.md section 9).
CREAM_BACKGROUND = "#FFF9F5"
DARK_BACKGROUND = "#0C0C0F"


def render_design_png(pixels: list[str | None], size: int) -> bytes:
    """
    Return PNG bytes of the design. See-through pixels show the background. A design drawn in
    White is invisible on cream but clear in the dark theme, so the checker sees both.
    """
    design_width = size * PIXEL_SCALE
    image = Image.new("RGB", (2 * design_width, design_width), CREAM_BACKGROUND)
    draw = ImageDraw.Draw(image)

    draw_design(draw, pixels, size, left_edge=0)
    draw.rectangle((design_width, 0, 2 * design_width - 1, design_width - 1), fill=DARK_BACKGROUND)
    draw_design(draw, pixels, size, left_edge=design_width)

    png_buffer = BytesIO()
    image.save(png_buffer, format="PNG")
    return png_buffer.getvalue()


def draw_design(draw: ImageDraw.ImageDraw, pixels: list[str | None], size: int, *, left_edge: int) -> None:
    """Draw the design's colored pixels, starting at `left_edge`."""
    for pixel_index, color in enumerate(pixels):
        if color is None:
            continue
        row, column = divmod(pixel_index, size)
        left = left_edge + column * PIXEL_SCALE
        top = row * PIXEL_SCALE
        right = left + PIXEL_SCALE - 1
        bottom = top + PIXEL_SCALE - 1
        draw.rectangle((left, top, right, bottom), fill=color)
