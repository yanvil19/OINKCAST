"""
Drawing a coin design as a PNG for the AI coin checker (BACKEND.md section 7):
each pixel scaled up 32×, on a cream background.
"""

from io import BytesIO

from PIL import Image, ImageDraw

from apps.coins.palette import CREAM_BACKGROUND

PIXEL_SCALE = 32


def render_coin_png(pixels: list[str | None], size: int) -> bytes:
    """Return PNG bytes of the design. Transparent pixels show the cream background."""
    image_width = size * PIXEL_SCALE
    image = Image.new("RGB", (image_width, image_width), CREAM_BACKGROUND)
    draw = ImageDraw.Draw(image)

    for pixel_index, color in enumerate(pixels):
        if color is None:
            continue
        row, column = divmod(pixel_index, size)
        left = column * PIXEL_SCALE
        top = row * PIXEL_SCALE
        right = left + PIXEL_SCALE - 1
        bottom = top + PIXEL_SCALE - 1
        draw.rectangle((left, top, right, bottom), fill=color)

    png_buffer = BytesIO()
    image.save(png_buffer, format="PNG")
    return png_buffer.getvalue()
