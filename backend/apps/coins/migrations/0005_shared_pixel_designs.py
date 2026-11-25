"""
Coins become pixel designs like profile frames. Their sizes come from the owner's drawing kit
instead of a fixed list, and the templates moved to the cosmetics app.
"""

from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("coins", "0004_fill_shown_designs"),
        # It copies the templates before they go away here.
        ("cosmetics", "0002_starter_templates"),
        ("rooms", "0001_initial"),
    ]

    operations = [
        migrations.DeleteModel(
            name="CoinTemplate",
        ),
        migrations.RemoveConstraint(
            model_name="coindesign",
            name="coin_design_known_size",
        ),
        migrations.RemoveConstraint(
            model_name="coindesign",
            name="coin_design_shown_size_and_pixels_together",
        ),
        migrations.AlterField(
            model_name="coindesign",
            name="size",
            field=models.IntegerField(),
        ),
        migrations.AddConstraint(
            model_name="coindesign",
            constraint=models.CheckConstraint(
                condition=models.Q(("size__gte", 6), ("size__lte", 16)), name="coindesign_size_in_range"
            ),
        ),
        migrations.AddConstraint(
            model_name="coindesign",
            constraint=models.CheckConstraint(
                condition=models.Q(
                    models.Q(("shown_pixels__isnull", True), ("shown_size__isnull", True)),
                    models.Q(
                        ("shown_pixels__isnull", False), ("shown_size__gte", 6), ("shown_size__lte", 16)
                    ),
                    _connector="OR",
                ),
                name="coindesign_shown_size_and_pixels_together",
            ),
        ),
        migrations.RemoveField(
            model_name="coindesign",
            name="palette",
        ),
    ]
