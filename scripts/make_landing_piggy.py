"""
Draws the landing page's big isometric piggy bank and saves it as pixel rows for PixelArt.

The piggy is built from simple 3D shapes (an egg-shaped body, a snout, four legs, two pointy
ears and a curly tail), seen from above at the classic 2:1 pixel isometric angle. Each screen
pixel follows its line of sight until it meets the piggy, then gets a tone from how much the
surface faces the light. Outlines go where the piggy meets the background and where one part
sits in front of another.

Characters in the output (STYLES.md section 8, monochrome theme tokens):
    "#"  Ink: outlines, eye, nostrils and the coin slot
    "o"  Page: lit surfaces
    "-"  Line: half shade
    "="  Line Strong: shade
    "s"  Line: the shadow on the ground
    "."  see-through

Run from the repository root (pure Python, no packages needed):
    python scripts/make_landing_piggy.py
"""

import math
from pathlib import Path

OUTPUT_FILE = Path(__file__).resolve().parent.parent / "frontend/src/features/landing/isometricPiggyPixels.ts"

# Art pixels per 3D unit: the piggy's body is 18 units long, so this gives about 67x61 pixels.
PIXELS_PER_UNIT = 2.4
# The drawing area searched for the piggy, in art pixels from the center.
SEARCH_HALF_WIDTH = 52
SEARCH_HALF_HEIGHT = 46

# The 3D model. X points to the snout, Y to the piggy's left side, Z up.
BODY_RADII = (9.0, 7.4, 7.2)
SNOUT_FRONT_X = 10.9
SNOUT_HALF_LENGTH = 1.9
SNOUT_RADIUS = 2.7
SNOUT_HEIGHT = -0.8
LEG_POSITIONS = [(5.0, 4.0), (5.0, -4.0), (-5.0, 4.0), (-5.0, -4.0)]
LEG_RADIUS = 1.9
GROUND_HEIGHT = -8.6
LEG_HALF_HEIGHT = 2.6
EAR_POSITIONS = [(4.4, 3.5), (4.4, -3.5)]
EAR_BASE_HEIGHT = 4.6
EAR_HEIGHT = 3.9
TAIL_CENTER = (-9.45, 0.0, 1.6)
EYE_CENTER = (6.3, 4.87, 2.0)
EYE_RADIUS = 0.75

# Classic isometric light: the top is brightest, the left face (+Y) is in half shade and the
# right face (+X, the snout) in shade.
LIGHT_DIRECTION = (-0.35, 0.45, 1.0)
LIT_ABOVE = 0.62
HALF_SHADE_ABOVE = 0.2

# Two neighbors this much farther away along the line of sight are different surfaces.
DEPTH_JUMP_FOR_OUTLINE = 1.4
SURFACE_HIT_DISTANCE = 0.01
SMALLEST_STEP = 0.02
RAY_START = 40.0
RAY_END = -40.0

NEIGHBOR_OFFSETS = ((1, 0), (-1, 0), (0, 1), (0, -1))
SHADE_TONES = ("o", "-", "=")


def length(*values: float) -> float:
    return math.sqrt(sum(value * value for value in values))


def normalize(x: float, y: float, z: float) -> tuple[float, float, float]:
    size = length(x, y, z) or 1
    return x / size, y / size, z / size


LIGHT = normalize(*LIGHT_DIRECTION)


# --- The shapes: each returns about how far a point is from its surface (negative inside). ---


def ellipsoid_distance(x: float, y: float, z: float, radii: tuple[float, float, float]) -> float:
    radius_x, radius_y, radius_z = radii
    scaled_length = length(x / radius_x, y / radius_y, z / radius_z)
    gradient_length = length(x / radius_x**2, y / radius_y**2, z / radius_z**2)
    if gradient_length == 0:
        return -min(radii)
    return scaled_length * (scaled_length - 1) / gradient_length


def cylinder_distance(distance_from_axis: float, offset_along_axis: float, half_length: float) -> float:
    outside_axis = abs(offset_along_axis) - half_length
    outside_length = length(max(distance_from_axis, 0), max(outside_axis, 0))
    return min(max(distance_from_axis, outside_axis), 0) + outside_length


def blend(first: float, second: float, softness: float) -> float:
    """Join two shapes with a rounded seam instead of a sharp crease."""
    overlap = max(softness - abs(first - second), 0) / softness
    return min(first, second) - overlap * overlap * softness / 4


def body(x: float, y: float, z: float) -> float:
    return ellipsoid_distance(x, y, z, BODY_RADII)


def snout(x: float, y: float, z: float) -> float:
    distance_from_axis = length(y, z - SNOUT_HEIGHT) - SNOUT_RADIUS
    return cylinder_distance(distance_from_axis, x - (SNOUT_FRONT_X - SNOUT_HALF_LENGTH), SNOUT_HALF_LENGTH)


def leg(x: float, y: float, z: float, leg_x: float, leg_y: float) -> float:
    distance_from_axis = length(x - leg_x, y - leg_y) - LEG_RADIUS
    return cylinder_distance(distance_from_axis, z - (GROUND_HEIGHT + LEG_HALF_HEIGHT), LEG_HALF_HEIGHT)


def pointy_ear(x: float, y: float, z: float, ear_x: float, ear_y: float) -> float:
    """A flat triangle: wide at the head, pointed at the top, leaning forward and outward."""
    height_above_base = z - EAR_BASE_HEIGHT
    outward = math.copysign(1, ear_y)
    local_x = (x - ear_x) - 0.55 * height_above_base
    local_y = (y - ear_y) - 0.3 * outward * height_above_base
    progress_to_tip = min(max(height_above_base / EAR_HEIGHT, 0), 1)
    half_width = 1.9 * (1 - progress_to_tip) + 0.2
    box_distance = max(
        abs(local_x) - 0.5,
        abs(local_y) - half_width,
        -height_above_base,
        height_above_base - EAR_HEIGHT,
    )
    # Not an exact distance, so it reports a little less to keep the ray from stepping through.
    return box_distance * 0.6


def curly_tail(x: float, y: float, z: float) -> float:
    """A small ring on the back, seen at an angle: the curl."""
    tail_x, tail_y, tail_z = TAIL_CENTER
    distance_from_ring = length(y - tail_y, z - tail_z) - 1.0
    return length(distance_from_ring, x - tail_x) - 0.42


def part_distances(x: float, y: float, z: float) -> dict[str, float]:
    distances = {"body": body(x, y, z), "snout": snout(x, y, z), "tail": curly_tail(x, y, z)}
    for index, (leg_x, leg_y) in enumerate(LEG_POSITIONS):
        distances[f"leg {index}"] = leg(x, y, z, leg_x, leg_y)
    for index, (ear_x, ear_y) in enumerate(EAR_POSITIONS):
        distances[f"ear {index}"] = pointy_ear(x, y, z, ear_x, ear_y)
    return distances


def piggy(x: float, y: float, z: float) -> float:
    shape = blend(body(x, y, z), snout(x, y, z), 1.4)
    for leg_x, leg_y in LEG_POSITIONS:
        shape = blend(shape, leg(x, y, z, leg_x, leg_y), 0.9)
    for ear_x, ear_y in EAR_POSITIONS:
        shape = blend(shape, pointy_ear(x, y, z, ear_x, ear_y), 0.7)
    return min(shape, curly_tail(x, y, z))


def nearest_part(x: float, y: float, z: float) -> str:
    distances = part_distances(x, y, z)
    return min(distances, key=distances.get)


def surface_normal(x: float, y: float, z: float) -> tuple[float, float, float]:
    step = 0.02
    return normalize(
        piggy(x + step, y, z) - piggy(x - step, y, z),
        piggy(x, y + step, z) - piggy(x, y - step, z),
        piggy(x, y, z + step) - piggy(x, y, z - step),
    )


def is_ink_detail(x: float, y: float, z: float) -> bool:
    """The coin slot on top, the eye, and the two nostrils."""
    is_coin_slot = z > BODY_RADII[2] - 1.0 and abs(y) < 0.5 and -3.4 < x < 1.6
    is_eye = length(x - EYE_CENTER[0], y - EYE_CENTER[1], z - EYE_CENTER[2]) < EYE_RADIUS
    is_on_snout_front = x > SNOUT_FRONT_X - 0.25
    nostril_distance = min(length(y - side * 1.05, z - SNOUT_HEIGHT) for side in (1, -1))
    is_nostril = is_on_snout_front and nostril_distance < 0.6
    return is_coin_slot or is_eye or is_nostril


# --- Looking at the piggy ---------------------------------------------------------------------
# Screen point (u, v) sees every 3D point (u + s, s, u/2 + s - v): moving along s walks the line
# of sight, so screen x is X - Y and screen y is (X + Y)/2 - Z. Bigger s is nearer the viewer.


def find_surface(u: float, v: float) -> tuple[float, tuple[float, float, float]] | None:
    """Walk the line of sight from the viewer until it meets the piggy. Returns (s, point)."""
    s = RAY_START
    while s > RAY_END:
        point = (u + s, s, u / 2 + s - v)
        distance = piggy(*point)
        if distance < SURFACE_HIT_DISTANCE:
            return s, point
        s -= max(distance / math.sqrt(3), SMALLEST_STEP)
    return None


def is_ground_shadow(u: float, v: float) -> bool:
    s = GROUND_HEIGHT - u / 2 + v
    ground_x = u + s
    ground_y = s
    return ((ground_x - 0.6) / 11.0) ** 2 + (ground_y / 8.6) ** 2 < 1


def shade_tone(x: float, y: float, z: float) -> str:
    normal_x, normal_y, normal_z = surface_normal(x, y, z)
    brightness = normal_x * LIGHT[0] + normal_y * LIGHT[1] + normal_z * LIGHT[2]
    if brightness > LIT_ABOVE:
        return "o"
    if brightness > HALF_SHADE_ABOVE:
        return "-"
    return "="


def tidy_lone_shade_pixels(tones: dict[tuple[int, int], str]) -> None:
    """A lone pixel inside a band of another shade takes that shade, so the bands look drawn."""
    for _ in range(2):
        for position, tone in list(tones.items()):
            if tone not in SHADE_TONES:
                continue
            column, row = position
            neighbor_tones = [tones.get((column + dc, row + dr)) for dc, dr in NEIGHBOR_OFFSETS]
            neighbor_shades = [neighbor for neighbor in neighbor_tones if neighbor in SHADE_TONES]
            all_agree = len(set(neighbor_shades)) == 1
            if len(neighbor_shades) >= 3 and all_agree and tone not in neighbor_shades:
                tones[position] = neighbor_shades[0]


def draw_piggy() -> list[str]:
    tones: dict[tuple[int, int], str] = {}
    depths: dict[tuple[int, int], float] = {}
    parts: dict[tuple[int, int], str] = {}

    for row in range(-SEARCH_HALF_HEIGHT, SEARCH_HALF_HEIGHT):
        for column in range(-SEARCH_HALF_WIDTH, SEARCH_HALF_WIDTH):
            u = column / PIXELS_PER_UNIT
            v = row / PIXELS_PER_UNIT
            hit = find_surface(u, v)
            if hit is None:
                if is_ground_shadow(u, v):
                    tones[(column, row)] = "s"
                continue

            depth, point = hit
            depths[(column, row)] = depth
            parts[(column, row)] = nearest_part(*point)
            if is_ink_detail(*point):
                tones[(column, row)] = "#"
            else:
                tones[(column, row)] = shade_tone(*point)

    tidy_lone_shade_pixels(tones)

    rows = []
    for row in range(-SEARCH_HALF_HEIGHT, SEARCH_HALF_HEIGHT):
        characters = []
        for column in range(-SEARCH_HALF_WIDTH, SEARCH_HALF_WIDTH):
            position = (column, row)
            if position not in tones:
                characters.append(".")
            elif position in depths and is_outline(position, depths, parts):
                characters.append("#")
            else:
                characters.append(tones[position])
        rows.append("".join(characters))
    return crop_to_drawing(rows)


def is_outline(
    position: tuple[int, int],
    depths: dict[tuple[int, int], float],
    parts: dict[tuple[int, int], str],
) -> bool:
    """Next to the background, or the nearer side of two parts or surfaces (so lines are 1 pixel)."""
    column, row = position
    depth = depths[position]
    for dc, dr in NEIGHBOR_OFFSETS:
        neighbor = (column + dc, row + dr)
        neighbor_depth = depths.get(neighbor)
        if neighbor_depth is None:
            return True
        if neighbor_depth < depth - DEPTH_JUMP_FOR_OUTLINE:
            return True
        if parts[neighbor] != parts[position] and neighbor_depth < depth:
            return True
    return False


def crop_to_drawing(rows: list[str]) -> list[str]:
    used_rows = [index for index, row in enumerate(rows) if row.strip(".")]
    rows = rows[used_rows[0] : used_rows[-1] + 1]
    left = min(len(row) - len(row.lstrip(".")) for row in rows if row.strip("."))
    right = max(len(row.rstrip(".")) for row in rows)
    return [row[left:right] for row in rows]


def write_typescript(rows: list[str]) -> None:
    lines = [
        "// Made by scripts/make_landing_piggy.py. Run it again instead of editing by hand.",
        "",
        "/**",
        " * The landing page's isometric piggy bank (STYLES.md section 8), one string per row.",
        ' * "#" Ink, "o" Page, "-" Line, "=" Line Strong, "s" the ground shadow, "." see-through.',
        " */",
        "export const ISOMETRIC_PIGGY_PIXELS = [",
        *[f'  "{row}",' for row in rows],
        "] as const;",
        "",
    ]
    OUTPUT_FILE.write_text("\n".join(lines), encoding="utf-8", newline="\n")


def main() -> None:
    rows = draw_piggy()
    write_typescript(rows)
    print(f"Saved a {len(rows[0])}x{len(rows)} piggy to {OUTPUT_FILE}")


if __name__ == "__main__":
    main()
