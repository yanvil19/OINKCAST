"""
Refund forgotten predictions (BACKEND.md section 5).

V1 has no background jobs. Run this by hand, or from an outside cron:
    python manage.py refund_overdue_predictions
"""

from typing import Any

from django.core.management.base import BaseCommand

from apps.minigames.services import play_due_rounds
from apps.predictions.services import refund_overdue_predictions


class Command(BaseCommand):
    help = "Play due minigames, then cancel and refund forgotten questions."

    def handle(self, *args: Any, **options: Any) -> None:
        played_count = play_due_rounds()
        refunded_count = refund_overdue_predictions()
        self.stdout.write(self.style.SUCCESS(f"Played {played_count} minigame round(s)."))
        self.stdout.write(self.style.SUCCESS(f"Refunded {refunded_count} forgotten prediction(s)."))
