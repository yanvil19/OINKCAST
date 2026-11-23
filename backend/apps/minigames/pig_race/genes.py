"""
Pig genes: the pig race's version of a DNA code (MINIGAMES.md section 3, "Genes").

A pig is a gene code: one letter (A, T, C or G) for each gene in PIG_GENES, in
that order. Each letter picks one of the gene's four options, so the code "TCAG..."
reads as "leg_length = short, leg_slope = forward, ...". The code is what gets
saved; the app only ever sees the option names (a pig's traits).
"""

import random
from dataclasses import dataclass

GENE_LETTERS = ("A", "T", "C", "G")

# Gene name -> option name, e.g. {"leg_length": "tall", "coat": "peach"}.
PigTraits = dict[str, str]


@dataclass(frozen=True)
class Gene:
    """One gene: its four options (for A, T, C and G) and how often each one is rolled."""

    name: str
    options: tuple[str, str, str, str]
    # Chance weights, in the same order as the options. Common options make most pigs
    # look like ordinary pigs, and the rare ones make the odd pig.
    weights: tuple[int, int, int, int]
    # Hidden genes aren't drawn. Players only see them after the race.
    is_hidden: bool = False


PIG_GENES: tuple[Gene, ...] = (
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

GENE_CODE_LENGTH = len(PIG_GENES)


def roll_gene_code(randomizer: random.Random) -> str:
    """A new random pig: one letter per gene, rolled with that gene's weights."""
    letters = []
    for gene in PIG_GENES:
        letter = randomizer.choices(GENE_LETTERS, weights=gene.weights)[0]
        letters.append(letter)
    return "".join(letters)


def is_valid_gene_code(gene_code: str) -> bool:
    if len(gene_code) != GENE_CODE_LENGTH:
        return False
    return all(letter in GENE_LETTERS for letter in gene_code)


def read_gene_code(gene_code: str) -> PigTraits:
    """The option each gene's letter picks, e.g. {"leg_length": "tall", ...}."""
    if not is_valid_gene_code(gene_code):
        raise ValueError(f"Not a pig gene code: {gene_code!r}")

    traits: PigTraits = {}
    for gene, letter in zip(PIG_GENES, gene_code, strict=True):
        option_index = GENE_LETTERS.index(letter)
        traits[gene.name] = gene.options[option_index]
    return traits


def visible_traits(traits: PigTraits) -> PigTraits:
    """The traits players can see before the race: everything except the hidden temper genes."""
    hidden_gene_names = {gene.name for gene in PIG_GENES if gene.is_hidden}
    return {name: option for name, option in traits.items() if name not in hidden_gene_names}
