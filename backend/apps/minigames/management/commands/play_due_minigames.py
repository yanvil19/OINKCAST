"""
Play minigame rounds whose picks have closed (MINIGAMES.md section 2).

V1 has no background jobs. Rounds are played when someone loads the room, so this
is only a backup. Run it by hand, or from an outside cron:
    python manage.py play_due_minigames
"""

from typing import Any

from django.core.management.base import BaseCommand

from apps.minigames.services import play_due_rounds


class Command(BaseCommand):
    help = "Play every minigame round whose picks have closed, and give out the rewards."

    def handle(self, *args: Any, **options: Any) -> None:
        played_count = play_due_rounds()
        self.stdout.write(self.style.SUCCESS(f"Played {played_count} minigame round(s)."))
