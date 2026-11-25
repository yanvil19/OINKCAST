"""
The pig splash's pigs (MINIGAMES.md section 4, "Genes"): every one wears a floatie. How genes
work is in pigs/genes.py.
"""

from apps.minigames.pigs.genes import Gene, PigBreed

SPLASH_PIG_BREED = PigBreed(
    genes=(
        # Body: a bigger pig pushes more water up.
        Gene("belly", ("slim", "round", "chubby", "very_chubby"), (25, 40, 25, 10)),
        Gene("head_size", ("small", "normal", "big", "giant"), (20, 45, 25, 10)),
        Gene("leg_length", ("stubby", "short", "normal", "tall"), (15, 30, 40, 15)),
        # Floatie: a bigger one holds the pig higher, out of the water. Style and color are
        # looks only.
        Gene("floatie_size", ("tiny", "small", "normal", "big"), (20, 30, 35, 15)),
        Gene("floatie_style", ("stripes", "dots", "donut", "duck"), (35, 25, 25, 15)),
        Gene("floatie_color", ("lemon", "rose", "mint", "grape"), (25, 25, 25, 25)),
        # Looks only.
        Gene("snout", ("button", "normal", "big", "huge"), (20, 45, 25, 10)),
        Gene("ears", ("tiny", "pointy", "floppy", "giant_floppy"), (15, 40, 35, 10)),
        Gene("eyes", ("dots", "big", "sleepy", "sparkly"), (40, 25, 20, 15)),
        Gene("coat", ("bubblegum", "peach", "latte", "lavender"), (40, 25, 20, 15)),
        Gene("pattern", ("none", "spots", "patch", "stripes"), (45, 25, 20, 10)),
        Gene("pattern_color", ("grape", "sky", "mint", "lemon"), (25, 25, 25, 25)),
        # Temper: hidden until the splash is over, so every splash keeps a little surprise.
        Gene("leak", ("tiny", "slow", "fast", "hissing"), (25, 40, 25, 10), is_hidden=True),
        Gene("kicks", ("calm", "steady", "wriggly", "very_wriggly"), (25, 40, 25, 10), is_hidden=True),
        Gene(
            "thirst", ("not_thirsty", "steady", "thirsty", "very_thirsty"), (30, 40, 20, 10), is_hidden=True
        ),
    )
)
