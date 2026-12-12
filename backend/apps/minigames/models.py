"""
Minigame rounds (DATABASE.md section 6, "MinigameRound").

A round is one minigame played in a room. It belongs to a prediction of kind
`minigame`: the round's entrants are the prediction's answers, and the round's
result is the prediction's correct answer.
"""

from django.db import models
from django.db.models import CheckConstraint, Q

MINIGAME_KEY_MAX_LENGTH = 30
SEED_MAX_LENGTH = 64


class MinigameRound(models.Model):
    prediction = models.OneToOneField(
        "predictions.Prediction", on_delete=models.PROTECT, related_name="minigame_round"
    )
    # Which minigame, by its key in registry.py (e.g. "pig_race").
    game = models.CharField(max_length=MINIGAME_KEY_MAX_LENGTH)
    # What the minigame saved about each entrant, in answer order (e.g. a pig's gene code).
    entrants = models.JSONField()
    # Made from secure randomness only when the round is played, after picks close,
    # so nobody can know the result while picks are open. Empty until then.
    seed = models.CharField(max_length=SEED_MAX_LENGTH, blank=True, default="")
    # What happened for the replay. Pig Fart stores private live state here until it finishes.
    outcome = models.JSONField(null=True, blank=True)
    played_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=["played_at"])]
        constraints = [
            CheckConstraint(
                condition=Q(played_at__isnull=True) | (~Q(seed="") & Q(outcome__isnull=False)),
                name="minigame_round_played_has_seed_and_outcome",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.game} round for prediction {self.prediction_id}"

    @property
    def is_played(self) -> bool:
        return self.played_at is not None
