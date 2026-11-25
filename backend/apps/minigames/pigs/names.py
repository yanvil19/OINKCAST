"""
Pig names: a first word and a second word, e.g. "Sir Truffles" or "Muddy Dumpling".

The words are fixed and friendly, so the names need no AI moderation. Every pig in
a round gets a different second word, so no two pigs share a name.
"""

import random

FIRST_WORDS = (
    "Sir",
    "Lady",
    "Captain",
    "Little",
    "Big",
    "Sweet",
    "Muddy",
    "Speedy",
    "Lucky",
    "Sleepy",
    "Fluffy",
    "Rosy",
    "Mighty",
    "Tiny",
    "Jolly",
    "Dizzy",
    "Sunny",
    "Bouncy",
)

SECOND_WORDS = (
    "Truffles",
    "Pudding",
    "Biscuit",
    "Peanut",
    "Waffles",
    "Pickles",
    "Noodle",
    "Muffin",
    "Button",
    "Hamlet",
    "Oinkers",
    "Snorty",
    "Turnip",
    "Dumpling",
    "Clover",
    "Bubbles",
    "Sprout",
    "Marshmallow",
    "Pebble",
    "Mochi",
)


def pick_pig_names(randomizer: random.Random, pig_count: int) -> list[str]:
    """`pig_count` different names. No more pigs than SECOND_WORDS."""
    second_words = randomizer.sample(SECOND_WORDS, pig_count)
    names = []
    for second_word in second_words:
        first_word = randomizer.choice(FIRST_WORDS)
        names.append(f"{first_word} {second_word}")
    return names
