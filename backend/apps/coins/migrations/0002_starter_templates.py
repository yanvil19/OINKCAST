"""
The free starter coin templates: heart, star and cat face (DATABASE.md section 5).

The designs are written out here instead of imported, because migrations must
keep working even if the app code changes later.
"""

from django.db import migrations

EMPTY = None
BUBBLEGUM = "#EFB6C8"
BLUSH = "#FFE3E3"
LEMON = "#F1EF99"
PEACH = "#FDDBBB"
LATTE = "#F3D7CA"
INK = "#2E2440"

# Each design is 6 rows of 6 pixels, top to bottom.
HEART_ROWS = [
    [EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY],
    [BUBBLEGUM, BUBBLEGUM, EMPTY, EMPTY, BUBBLEGUM, BUBBLEGUM],
    [BUBBLEGUM, BLUSH, BUBBLEGUM, BUBBLEGUM, BUBBLEGUM, BUBBLEGUM],
    [BUBBLEGUM, BUBBLEGUM, BUBBLEGUM, BUBBLEGUM, BUBBLEGUM, BUBBLEGUM],
    [EMPTY, BUBBLEGUM, BUBBLEGUM, BUBBLEGUM, BUBBLEGUM, EMPTY],
    [EMPTY, EMPTY, BUBBLEGUM, BUBBLEGUM, EMPTY, EMPTY],
]

STAR_ROWS = [
    [EMPTY, EMPTY, LEMON, LEMON, EMPTY, EMPTY],
    [EMPTY, EMPTY, LEMON, LEMON, EMPTY, EMPTY],
    [LEMON, LEMON, LEMON, LEMON, LEMON, LEMON],
    [EMPTY, LEMON, PEACH, PEACH, LEMON, EMPTY],
    [EMPTY, LEMON, LEMON, LEMON, LEMON, EMPTY],
    [LEMON, LEMON, EMPTY, EMPTY, LEMON, LEMON],
]

CAT_FACE_ROWS = [
    [PEACH, PEACH, EMPTY, EMPTY, PEACH, PEACH],
    [PEACH, LATTE, PEACH, PEACH, LATTE, PEACH],
    [PEACH, INK, PEACH, PEACH, INK, PEACH],
    [PEACH, PEACH, BUBBLEGUM, BUBBLEGUM, PEACH, PEACH],
    [PEACH, PEACH, PEACH, PEACH, PEACH, PEACH],
    [EMPTY, PEACH, PEACH, PEACH, PEACH, EMPTY],
]

STARTER_TEMPLATES = [
    ("Heart", HEART_ROWS),
    ("Star", STAR_ROWS),
    ("Cat face", CAT_FACE_ROWS),
]


def add_starter_templates(apps, schema_editor) -> None:
    CoinTemplate = apps.get_model("coins", "CoinTemplate")
    for name, rows in STARTER_TEMPLATES:
        pixels = [color for row in rows for color in row]
        CoinTemplate.objects.update_or_create(name=name, defaults={"size": len(rows), "pixels": pixels})


def remove_starter_templates(apps, schema_editor) -> None:
    CoinTemplate = apps.get_model("coins", "CoinTemplate")
    template_names = [name for name, _rows in STARTER_TEMPLATES]
    CoinTemplate.objects.filter(name__in=template_names).delete()


class Migration(migrations.Migration):
    dependencies = [
        ("coins", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(add_starter_templates, remove_starter_templates),
    ]
