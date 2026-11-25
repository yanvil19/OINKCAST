"""The pig race's pigs (MINIGAMES.md section 3, "Genes"). How genes work is in pigs/genes.py."""

from apps.minigames.pigs.genes import Gene, PigBreed

RACE_PIG_BREED = PigBreed(
    genes=(
        # Body: longer and rounder pigs are steadier but heavier.
        Gene("body_length", ("short", "normal", "long", "sausage"), (25, 45, 20, 10)),
        Gene("belly", ("slim", "round", "chubby", "very_chubby"), (25, 40, 25, 10)),
        # Legs: the biggest say in how a pig runs.
        Gene("leg_length", ("stubby", "short", "normal", "tall"), (10, 25, 45, 20)),
        Gene("leg_thickness", ("thin", "normal", "thick", "chunky"), (20, 45, 25, 10)),
        Gene("leg_slope", ("back", "straight", "forward", "far_forward"), (15, 45, 30, 10)),
        # Head: a big head makes a pig wobbly.
        Gene("head_size", ("small", "normal", "big", "giant"), (20, 45, 25, 10)),
        # Looks only, except the eyes: a pig with sleepy eyes dozes off more often.
        Gene("snout", ("button", "normal", "big", "huge"), (20, 45, 25, 10)),
        Gene("ears", ("tiny", "pointy", "floppy", "giant_floppy"), (15, 40, 35, 10)),
        Gene("eyes", ("dots", "big", "sleepy", "sparkly"), (40, 25, 20, 15)),
        Gene("tail", ("straight", "curl", "double_curl", "tiny"), (15, 50, 20, 15)),
        Gene("coat", ("bubblegum", "peach", "latte", "lavender"), (40, 25, 20, 15)),
        Gene("pattern", ("none", "spots", "patch", "stripes"), (45, 25, 20, 10)),
        Gene("pattern_color", ("grape", "sky", "mint", "lemon"), (25, 25, 25, 25)),
        # Temper: hidden until the race is over, so every race keeps a little surprise.
        Gene("energy", ("steady", "quick_start", "strong_finish", "fades"), (40, 20, 20, 20), is_hidden=True),
        Gene("focus", ("focused", "steady", "curious", "very_curious"), (30, 40, 20, 10), is_hidden=True),
    )
)
