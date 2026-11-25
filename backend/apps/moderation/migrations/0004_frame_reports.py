"""Reports can be about a player's frame too, so their copy of the design isn't only a coin."""

import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("moderation", "0003_fill_reported_coins"),
        ("rooms", "0001_initial"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.RemoveConstraint(
            model_name="report",
            name="report_one_open_per_reporter_room_target",
        ),
        migrations.RenameField(
            model_name="report",
            old_name="coin_pixels",
            new_name="design_pixels",
        ),
        migrations.RenameField(
            model_name="report",
            old_name="coin_size",
            new_name="design_size",
        ),
        migrations.AddField(
            model_name="report",
            name="reported_user",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.PROTECT,
                related_name="reports_received",
                to=settings.AUTH_USER_MODEL,
            ),
        ),
        migrations.AlterField(
            model_name="report",
            name="target",
            field=models.CharField(
                choices=[("coin_design", "Coin Design"), ("profile_frame", "Profile Frame")],
                default="coin_design",
                max_length=20,
            ),
        ),
        migrations.AddConstraint(
            model_name="report",
            constraint=models.UniqueConstraint(
                condition=models.Q(("status", "open"), ("target", "coin_design")),
                fields=("reporter", "room"),
                name="report_one_open_per_reporter_and_coin",
            ),
        ),
        migrations.AddConstraint(
            model_name="report",
            constraint=models.UniqueConstraint(
                condition=models.Q(("status", "open"), ("target", "profile_frame")),
                fields=("reporter", "reported_user"),
                name="report_one_open_per_reporter_and_frame",
            ),
        ),
        migrations.AddConstraint(
            model_name="report",
            constraint=models.CheckConstraint(
                condition=models.Q(
                    models.Q(("reported_user__isnull", True), ("target", "coin_design")),
                    models.Q(("reported_user__isnull", False), ("target", "profile_frame")),
                    _connector="OR",
                ),
                name="report_says_whose_frame_it_is",
            ),
        ),
    ]
