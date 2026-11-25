"""
Pig genes: the minigames' version of a DNA code (MINIGAMES.md section 2, "Pigs").

Every minigame with pigs has its own breed: a list of genes. A pig is a gene code: one
letter (A, T, C or G) for each gene of its breed, in that order. Each letter picks one
of the gene's four options, so the code "TCAG..." reads as "leg_length = short,
leg_slope = forward, ...". The code is what gets saved; the app only ever sees the
option names (a pig's traits).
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
    # Hidden genes aren't drawn. Players only see them after the round is played.
    is_hidden: bool = False


@dataclass(frozen=True)
class PigBreed:
    """
    The genes of one minigame's pigs, in the order of the letters in a gene code. Saved
    rounds hold gene codes, so never reorder, remove or insert genes once a game is live.
    """

    genes: tuple[Gene, ...]

    @property
    def gene_code_length(self) -> int:
        return len(self.genes)

    def roll_gene_code(self, randomizer: random.Random) -> str:
        """A new random pig: one letter per gene, rolled with that gene's weights."""
        letters = []
        for gene in self.genes:
            letter = randomizer.choices(GENE_LETTERS, weights=gene.weights)[0]
            letters.append(letter)
        return "".join(letters)

    def is_valid_gene_code(self, gene_code: str) -> bool:
        if len(gene_code) != self.gene_code_length:
            return False
        return all(letter in GENE_LETTERS for letter in gene_code)

    def read_gene_code(self, gene_code: str) -> PigTraits:
        """The option each gene's letter picks, e.g. {"leg_length": "tall", ...}."""
        if not self.is_valid_gene_code(gene_code):
            raise ValueError(f"Not a pig gene code: {gene_code!r}")

        traits: PigTraits = {}
        for gene, letter in zip(self.genes, gene_code, strict=True):
            option_index = GENE_LETTERS.index(letter)
            traits[gene.name] = gene.options[option_index]
        return traits

    def visible_traits(self, traits: PigTraits) -> PigTraits:
        """The traits players can see before the round: everything except the hidden genes."""
        hidden_gene_names = {gene.name for gene in self.genes if gene.is_hidden}
        return {name: option for name, option in traits.items() if name not in hidden_gene_names}
