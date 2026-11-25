"""
The free starter drawings for 8×8 frames: heart, star, cat face and piggy (DATABASE.md section 5).
They replace the 6×6 coin templates. Templates that an admin added themselves move here too.

The designs are written out here instead of imported, because migrations must keep working even
if the app code changes later.
"""

from django.db import migrations
from django.db.backends.base.schema import BaseDatabaseSchemaEditor
from django.db.migrations.state import StateApps

EMPTY = "."
COLORS_BY_LETTER = {
    EMPTY: None,
    "b": "#EFB6C8",  # Bubblegum
    "h": "#FFE3E3",  # Blush
    "l": "#F1EF99",  # Lemon
    "p": "#FDDBBB",  # Peach
    "t": "#F3D7CA",  # Latte
    "k": "#2E2440",  # Ink
}

# Each design is 8 rows of 8 pixels, top to bottom.
HEART_ROWS = [
    ".bb..bb.",
    "bhbbbbbb",
    "bhbbbbbb",
    "bbbbbbbb",
    "bbbbbbbb",
    ".bbbbbb.",
    "..bbbb..",
    "...bb...",
]

STAR_ROWS = [
    "...ll...",
    "...ll...",
    "llllllll",
    ".llllll.",
    "..lppl..",
    ".llppll.",
    ".ll..ll.",
    "ll....ll",
]

CAT_FACE_ROWS = [
    "p......p",
    "pp....pp",
    "ptpppptp",
    "pppppppp",
    "pkppppkp",
    "pppbbppp",
    "pppppppp",
    ".pppppp.",
]

PIGGY_ROWS = [
    "b......b",
    "bb....bb",
    "bbbbbbbb",
    "bkbbbbkb",
    "bbhhhhbb",
    "bbkhhkbb",
    "bbhhhhbb",
    ".bbbbbb.",
]

STARTER_TEMPLATES = [
    ("Heart", HEART_ROWS),
    ("Star", STAR_ROWS),
    ("Cat face", CAT_FACE_ROWS),
    ("Piggy", PIGGY_ROWS),
]


def add_starter_templates(apps: StateApps, schema_editor: BaseDatabaseSchemaEditor) -> None:
    design_template_model = apps.get_model("cosmetics", "DesignTemplate")
    for name, rows in STARTER_TEMPLATES:
        pixels = [COLORS_BY_LETTER[letter] for row in rows for letter in row]
        design_template_model.objects.create(name=name, size=len(rows), pixels=pixels)

    coin_template_model = apps.get_model("coins", "CoinTemplate")
    starter_names = [name for name, _rows in STARTER_TEMPLATES]
    templates_from_admins = coin_template_model.objects.exclude(name__in=starter_names).order_by("id")
    for template in templates_from_admins:
        design_template_model.objects.create(name=template.name, size=template.size, pixels=template.pixels)


class Migration(migrations.Migration):
    dependencies = [
        ("cosmetics", "0001_initial"),
        ("coins", "0004_fill_shown_designs"),
    ]

    operations = [
        migrations.RunPython(add_starter_templates, migrations.RunPython.noop),
    ]
