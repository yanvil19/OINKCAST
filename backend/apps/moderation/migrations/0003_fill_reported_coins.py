"""
Give the open reports made before reports kept a copy of the coin the closest thing there is:
the room's coin design today, which is what admins saw on them until now.
"""

from django.db import migrations
from django.db.backends.base.schema import BaseDatabaseSchemaEditor
from django.db.migrations.state import StateApps


def fill_reported_coins(apps: StateApps, schema_editor: BaseDatabaseSchemaEditor) -> None:
    report_model = apps.get_model("moderation", "Report")
    coin_design_model = apps.get_model("coins", "CoinDesign")

    open_reports = report_model.objects.filter(status="open", coin_pixels__isnull=True)
    for report in open_reports.iterator():
        coin_design = coin_design_model.objects.filter(room_id=report.room_id).first()
        if coin_design is None:
            continue
        report.coin_size = coin_design.size
        report.coin_pixels = coin_design.pixels
        report.save(update_fields=["coin_size", "coin_pixels"])


class Migration(migrations.Migration):
    dependencies = [
        ("coins", "0004_fill_shown_designs"),
        ("moderation", "0002_report_coin"),
    ]

    operations = [
        migrations.RunPython(fill_reported_coins, migrations.RunPython.noop),
    ]
