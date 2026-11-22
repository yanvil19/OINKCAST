"""
Make the pixel world map for the landing page (FRONTEND.md section 3, "Landing page").

Reads Natural Earth's countries (public domain, "Admin 0 - Countries", 1:50m) as GeoJSON and
cuts the world into square pixels of 3 degrees. Each land pixel belongs to one country. A
country too small for a whole pixel still gets the pixel it sits in, so every country a
player can choose lights up somewhere.

Writes two files:
- frontend/src/features/landing/worldMapPixels.ts: the map size and each country's pixels.
- backend/apps/accounts/countries.py: the country codes a player can choose.

Run from the repository root, then format the two files:
    python scripts/make_world_map.py path/to/ne_50m_admin_0_countries.geojson
    cd frontend && npx prettier --write src/features/landing/worldMapPixels.ts
    cd backend && .venv/Scripts/ruff format apps/accounts/countries.py

Get the GeoJSON from https://github.com/nvkelso/natural-earth-vector (geojson folder).
"""

import json
import sys
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path

PIXEL_DEGREES = 3
MAP_COLUMNS = 360 // PIXEL_DEGREES
# From the top of Greenland down to the tip of South America. Antarctica is left out.
TOP_LATITUDE = 84
MAP_ROWS = 47
# Each pixel is tested at this many points across and down (16 points in all). It counts as
# land when at least LAND_POINTS_NEEDED of them are on land, so thin islands still show.
SAMPLES_PER_SIDE = 4
LAND_POINTS_NEEDED = 3
# Codes Natural Earth uses for places without their own ISO code.
NO_CODE = "-99"
LEFT_OUT_CODES = {"AQ"}  # Antarctica: below the map.
# Shorter names where Natural Earth's English name is the long official one.
NAME_OVERRIDES = {"CN": "China"}

REPOSITORY = Path(__file__).resolve().parent.parent
FRONTEND_FILE = REPOSITORY / "frontend/src/features/landing/worldMapPixels.ts"
BACKEND_FILE = REPOSITORY / "backend/apps/accounts/countries.py"

Point = tuple[float, float]
Ring = list[Point]


@dataclass
class Shape:
    """One polygon: its outer ring, its holes (lakes), and its bounding box to skip it quickly."""

    rings: list[Ring]
    min_longitude: float
    max_longitude: float
    min_latitude: float
    max_latitude: float

    def contains(self, longitude: float, latitude: float) -> bool:
        is_outside_box = (
            longitude < self.min_longitude
            or longitude > self.max_longitude
            or latitude < self.min_latitude
            or latitude > self.max_latitude
        )
        if is_outside_box:
            return False
        # Even-odd rule over all rings: inside the outer ring and not in a hole.
        crossings = 0
        for ring in self.rings:
            if ray_crosses_ring(longitude, latitude, ring):
                crossings += 1
        return crossings % 2 == 1

    def area(self) -> float:
        return abs(ring_area(self.rings[0]))


@dataclass
class Country:
    code: str
    name: str
    shapes: list[Shape] = field(default_factory=list)
    pixels: set[int] = field(default_factory=set)


def ray_crosses_ring(longitude: float, latitude: float, ring: Ring) -> bool:
    """True when a ray from the point to the east crosses the ring an odd number of times."""
    is_inside = False
    previous_longitude, previous_latitude = ring[-1]
    for current_longitude, current_latitude in ring:
        edge_spans_latitude = (current_latitude > latitude) != (previous_latitude > latitude)
        if edge_spans_latitude:
            share_of_edge = (latitude - current_latitude) / (previous_latitude - current_latitude)
            crossing_longitude = current_longitude + share_of_edge * (previous_longitude - current_longitude)
            if longitude < crossing_longitude:
                is_inside = not is_inside
        previous_longitude, previous_latitude = current_longitude, current_latitude
    return is_inside


def ring_area(ring: Ring) -> float:
    """Shoelace formula, in square degrees. Only used to find a country's biggest shape."""
    total = 0.0
    previous_longitude, previous_latitude = ring[-1]
    for current_longitude, current_latitude in ring:
        total += previous_longitude * current_latitude - current_longitude * previous_latitude
        previous_longitude, previous_latitude = current_longitude, current_latitude
    return total / 2


def make_shape(polygon: list[list[list[float]]]) -> Shape:
    rings = [[(point[0], point[1]) for point in ring] for ring in polygon]
    outer_ring = rings[0]
    return Shape(
        rings=rings,
        min_longitude=min(point[0] for point in outer_ring),
        max_longitude=max(point[0] for point in outer_ring),
        min_latitude=min(point[1] for point in outer_ring),
        max_latitude=max(point[1] for point in outer_ring),
    )


def read_countries(geojson_path: Path) -> dict[str, Country]:
    """The countries by ISO code. Places sharing a code (Australia and its islands) are one country."""
    features = json.loads(geojson_path.read_text(encoding="utf-8"))["features"]
    countries: dict[str, Country] = {}
    for feature in features:
        properties = feature["properties"]
        code = properties["ISO_A2_EH"]
        if code == NO_CODE or code in LEFT_OUT_CODES:
            continue

        geometry = feature["geometry"]
        # A MultiPolygon is a list of polygons. A Polygon is one, so it goes in a list of one.
        polygons = geometry["coordinates"]
        if geometry["type"] == "Polygon":
            polygons = [geometry["coordinates"]]
        shapes = [make_shape(polygon) for polygon in polygons]

        name = NAME_OVERRIDES.get(code, properties["NAME_EN"])
        if code not in countries:
            countries[code] = Country(code=code, name=name)
        countries[code].shapes.extend(shapes)
    return countries


def pixel_number(column: int, row: int) -> int:
    return row * MAP_COLUMNS + column


def pixel_at(longitude: float, latitude: float) -> int | None:
    """The pixel a point falls in, or None above or below the map."""
    column = int((longitude + 180) // PIXEL_DEGREES)
    row = int((TOP_LATITUDE - latitude) // PIXEL_DEGREES)
    column = min(max(column, 0), MAP_COLUMNS - 1)
    if row < 0 or row >= MAP_ROWS:
        return None
    return pixel_number(column, row)


def country_at(longitude: float, latitude: float, countries: list[Country]) -> Country | None:
    for country in countries:
        for shape in country.shapes:
            if shape.contains(longitude, latitude):
                return country
    return None


def fill_pixels(countries: dict[str, Country]) -> None:
    """Give each land pixel to the country that covers most of its test points."""
    all_countries = list(countries.values())
    step = PIXEL_DEGREES / SAMPLES_PER_SIDE
    for row in range(MAP_ROWS):
        for column in range(MAP_COLUMNS):
            west_longitude = -180 + column * PIXEL_DEGREES
            north_latitude = TOP_LATITUDE - row * PIXEL_DEGREES
            points_per_country: Counter[str] = Counter()
            for down in range(SAMPLES_PER_SIDE):
                for across in range(SAMPLES_PER_SIDE):
                    longitude = west_longitude + (across + 0.5) * step
                    latitude = north_latitude - (down + 0.5) * step
                    country = country_at(longitude, latitude, all_countries)
                    if country is not None:
                        points_per_country[country.code] += 1

            land_points = sum(points_per_country.values())
            if land_points >= LAND_POINTS_NEEDED:
                biggest_code = points_per_country.most_common(1)[0][0]
                countries[biggest_code].pixels.add(pixel_number(column, row))


def give_small_countries_a_pixel(countries: dict[str, Country]) -> None:
    """A country with no pixel of its own gets the pixel in the middle of its biggest shape."""
    for country in countries.values():
        if country.pixels:
            continue
        biggest_shape = max(country.shapes, key=lambda shape: shape.area())
        middle_longitude = (biggest_shape.min_longitude + biggest_shape.max_longitude) / 2
        middle_latitude = (biggest_shape.min_latitude + biggest_shape.max_latitude) / 2
        pixel = pixel_at(middle_longitude, middle_latitude)
        if pixel is not None:
            country.pixels.add(pixel)


def write_frontend_file(countries: list[Country]) -> None:
    lines = [
        "// Generated by scripts/make_world_map.py from Natural Earth (public domain). Don't edit by hand.",
        "",
        "/** The world map is this many square pixels across and down (3 degrees each). */",
        f"export const WORLD_MAP_COLUMNS = {MAP_COLUMNS};",
        f"export const WORLD_MAP_ROWS = {MAP_ROWS};",
        "",
        "/**",
        " * A country on the map: its ISO code, its English name, and its pixels, numbered row by",
        " * row from the top left (row * WORLD_MAP_COLUMNS + column). A tiny country can share its",
        " * one pixel with a bigger neighbor.",
        " */",
        "export type MapCountry = {",
        "  code: string;",
        "  name: string;",
        "  pixels: readonly number[];",
        "};",
        "",
        "/** Every country a player can choose, sorted by name. */",
        "export const MAP_COUNTRIES: readonly MapCountry[] = [",
    ]
    for country in countries:
        pixels = ", ".join(str(pixel) for pixel in sorted(country.pixels))
        lines.append(
            f"  {{ code: {json.dumps(country.code)}, name: {json.dumps(country.name)}, pixels: [{pixels}] }},"
        )
    lines.append("];")
    FRONTEND_FILE.parent.mkdir(parents=True, exist_ok=True)
    FRONTEND_FILE.write_text("\n".join(lines) + "\n", encoding="utf-8")


def write_backend_file(countries: list[Country]) -> None:
    codes = ", ".join(json.dumps(country.code) for country in sorted(countries, key=lambda item: item.code))
    lines = [
        '"""',
        'The countries a player can choose (FRONTEND.md section 5, "Welcome Step").',
        "",
        "Generated by scripts/make_world_map.py from Natural Earth (public domain), the same list as",
        "the landing page's world map. Don't edit by hand.",
        '"""',
        "",
        f"COUNTRY_CODES = frozenset({{{codes}}})",
    ]
    BACKEND_FILE.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python scripts/make_world_map.py path/to/ne_50m_admin_0_countries.geojson")
    countries = read_countries(Path(sys.argv[1]))
    fill_pixels(countries)
    give_small_countries_a_pixel(countries)

    countries_on_map = [country for country in countries.values() if country.pixels]
    countries_on_map.sort(key=lambda country: country.name)
    write_frontend_file(countries_on_map)
    write_backend_file(countries_on_map)

    land_pixels = set()
    for country in countries_on_map:
        land_pixels.update(country.pixels)
    left_out = sorted(code for code, country in countries.items() if not country.pixels)
    print(f"{len(countries_on_map)} countries, {len(land_pixels)} land pixels. Not on the map: {left_out}")


if __name__ == "__main__":
    main()
