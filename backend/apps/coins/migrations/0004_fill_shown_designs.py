"""
Fill the new fields for the designs saved so far: an approved design is the one its room
shows, and a rejected one means the room's later designs wait for an admin.
"""

from django.db import migrations
from django.db.backends.base.schema import BaseDatabaseSchemaEditor
from django.db.migrations.state import StateApps
from django.db.models import F


def fill_shown_designs(apps: StateApps, schema_editor: BaseDatabaseSchemaEditor) -> None:
    coin_design_model = apps.get_model("coins", "CoinDesign")
    coin_design_model.objects.filter(status="approved").update(shown_size=F("size"), shown_pixels=F("pixels"))
    coin_design_model.objects.filter(status="rejected").update(needs_admin_review=True)


class Migration(migrations.Migration):
    dependencies = [
        ("coins", "0003_shown_design_and_admin_review"),
    ]

    operations = [
        migrations.RunPython(fill_shown_designs, migrations.RunPython.noop),
    ]
