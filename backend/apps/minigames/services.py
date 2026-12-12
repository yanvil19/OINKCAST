"""
Minigame business rules (MINIGAMES.md section 2).

A minigame round is a prediction of kind `minigame`, so picks, the coin pool,
rewards and refunds all go through predictions/services.py and its locks. This
file only adds what's different: the minigame makes the answers, and playing it
gives the result.

V1 has no background jobs, so a round is played the first time someone asks for it
after picks close: when the room's predictions load, when someone with a pick loads
/me or /piggybank, or with `python manage.py play_due_minigames`.
"""

import secrets

from django.db import transaction
from django.db.models import QuerySet

from apps.accounts.models import User
from apps.common import clock
from apps.minigames.errors import InvalidMinigameError, MinigameNotPlayedError, MinigameRoundNotFoundError
from apps.minigames.minigame import Minigame
from apps.minigames.models import MinigameRound
from apps.minigames.pig_fart import live_round
from apps.minigames.pig_fart.game import PIG_FART_KEY
from apps.minigames.registry import ALL_MINIGAMES, get_minigame
from apps.predictions import services as prediction_services
from apps.predictions.models import Answer, Prediction
from apps.rooms import services as room_services
from apps.rooms.errors import RoomNotFoundError
from apps.rooms.permissions import Role, can_view_room, require_room_role
from apps.sitesettings.services import ensure_not_in_maintenance, get_system_settings

# 32 random characters: far too many to guess while picks are open.
SEED_BYTES = 16


def list_minigames() -> tuple[Minigame, ...]:
    return ALL_MINIGAMES


# --- Starting a round ---------------------------------------------------------


def start_minigame(
    *,
    user: User,
    room_id: int,
    game_key: str,
    entrant_count: int,
    timer_seconds: int,
) -> Prediction:
    """
    Start a minigame round in a room (owner or mod): the minigame makes its entrants,
    and they become the answers of a new prediction that players pick on.
    """
    ensure_not_in_maintenance()
    minigame = get_minigame(game_key)

    room = room_services.get_room(room_id)
    require_room_role(user, room, Role.MOD)

    if not minigame.min_entrants <= entrant_count <= minigame.max_entrants:
        raise InvalidMinigameError(
            f"Choose {minigame.min_entrants} to {minigame.max_entrants} for {minigame.name}.",
            details={
                "field": "entrant_count",
                "min_entrants": minigame.min_entrants,
                "max_entrants": minigame.max_entrants,
            },
        )

    # Making the lineup can take a moment (the pig race tries out its pigs), so it
    # runs before any row is locked.
    lineup = minigame.make_lineup(entrant_count)
    # The same checks as a mod's own prediction: timer limits, answer lengths and so on.
    # The entrant names come from the minigame's own word lists, so they skip the AI
    # text moderation that public rooms use for typed text.
    draft = prediction_services.clean_prediction_draft(
        question=minigame.question,
        answers=lineup.entrant_names,
        rules=minigame.rules,
        timer_seconds=timer_seconds,
        system_settings=get_system_settings(),
    )

    with transaction.atomic():
        locked_room = prediction_services.lock_room_for_new_prediction(user=user, room_id=room.pk)
        prediction = prediction_services.add_prediction_to_locked_room(
            room=locked_room, user=user, draft=draft, kind=Prediction.Kind.MINIGAME
        )
        MinigameRound.objects.create(prediction=prediction, game=minigame.key, entrants=lineup.entrants)
    return prediction


# --- Playing rounds -------------------------------------------------------------


def rounds_due_to_play(*, room_id: int | None = None, user_id: int | None = None) -> QuerySet[MinigameRound]:
    """Rounds whose picks have closed but that haven't been played yet."""
    rounds = MinigameRound.objects.filter(
        played_at__isnull=True,
        prediction__status=Prediction.Status.OPEN,
        prediction__locks_at__lte=clock.now(),
        prediction__removed_at__isnull=True,
        prediction__room__deleted_at__isnull=True,
    )
    if room_id is not None:
        rounds = rounds.filter(prediction__room_id=room_id)
    if user_id is not None:
        rounds = rounds.filter(prediction__picks__user_id=user_id)
    return rounds


def play_due_rounds(*, room_id: int | None = None, user_id: int | None = None) -> int:
    """Play every round whose picks have closed. Returns how many were played."""
    round_ids = list(
        rounds_due_to_play(room_id=room_id, user_id=user_id)
        .order_by("id")
        .values_list("id", flat=True)
        .distinct()
    )
    played_count = 0
    for round_id in round_ids:
        if play_round(round_id):
            played_count += 1
    return played_count


def play_round(round_id: int) -> bool:
    """
    Play one round and give out the rewards, in one transaction and only once.
    Returns False when there was nothing to do (already played, cancelled, or picks
    still open).

    Lock order is the same as every prediction action: prediction, then room, then
    piggy banks (inside resolve_locked_prediction).
    """
    with transaction.atomic():
        prediction_id = (
            MinigameRound.objects.filter(pk=round_id).values_list("prediction_id", flat=True).first()
        )
        if prediction_id is None:
            return False

        # 1. The prediction first: whoever gets this lock plays the round, and
        #    everyone else waits here and then finds it already played.
        prediction = Prediction.objects.select_for_update().filter(pk=prediction_id).first()
        if prediction is None or prediction.status != Prediction.Status.OPEN:
            return False
        if prediction.removed_at is not None or clock.now() < prediction.locks_at:
            return False
        # 2. Then the room. Rounds in a deleted room are refunded instead
        #    (refund_overdue_predictions).
        try:
            room = prediction_services.lock_room_of_prediction(prediction)
        except RoomNotFoundError:
            return False

        minigame_round = MinigameRound.objects.get(pk=round_id)
        if minigame_round.is_played:
            return False

        # The seed is made only now, after picks closed, so nobody could know the
        # result while picks were open (MINIGAMES.md section 2, "Fair play").
        seed = secrets.token_hex(SEED_BYTES)
        if minigame_round.game == PIG_FART_KEY:
            return live_round.advance_due_round(minigame_round, prediction, room, seed)
        minigame = get_minigame(minigame_round.game)
        played_round = minigame.play(minigame_round.entrants, seed)

        minigame_round.seed = seed
        minigame_round.outcome = played_round.outcome
        minigame_round.played_at = clock.now()
        minigame_round.save(update_fields=["seed", "outcome", "played_at"])

        correct_answer = Answer.objects.get(prediction=prediction, order=played_round.first_place_index)
        prediction_services.resolve_locked_prediction(
            prediction=prediction, room=room, correct_answer=correct_answer, resolved_by=None
        )
    return True


# --- Replays --------------------------------------------------------------------


def get_played_round(*, user: User, prediction_id: int, viewer_is_admin: bool) -> MinigameRound:
    """
    A prediction's played round, for its replay. Anyone who can see the room can watch it,
    like the room's predictions. Private rooms answer "not found" to outsiders.
    """
    minigame_round = (
        MinigameRound.objects.select_related("prediction__room")
        .filter(prediction_id=prediction_id, prediction__removed_at__isnull=True)
        .first()
    )
    if minigame_round is None:
        raise MinigameRoundNotFoundError()

    room = minigame_round.prediction.room
    if not can_view_room(user, room, viewer_is_admin=viewer_is_admin):
        raise RoomNotFoundError()
    if not minigame_round.is_played:
        raise MinigameNotPlayedError()
    return minigame_round
