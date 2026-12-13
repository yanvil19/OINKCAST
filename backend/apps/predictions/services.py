"""
Prediction business rules (BACKEND.md sections 3 and 5, SECURITY.md section 5).

Lock order is always: prediction → room → piggy banks (sorted by user id).
Every action on an existing prediction locks the prediction row first and
re-checks its status while holding the lock, so a pick can never slip in while
a prediction is being resolved or cancelled.

Live updates: V1 rooms have at most 30 members and picks are rate limited
(10 per minute per user), so `pick_made` events are sent without throttling.
Add throttling when bigger rooms arrive (CODING-RULES.md section 6).
"""

from dataclasses import dataclass
from datetime import timedelta

from django.db import transaction
from django.db.models import F, Prefetch, Q, QuerySet

from apps.accounts.models import User
from apps.common import clock
from apps.minigames.pig_fart.game import PIG_FART_KEY
from apps.moderation import services as moderation_services
from apps.moderation.models import FlaggedContent
from apps.piggybank import services as piggybank_services
from apps.piggybank.models import CoinLedger
from apps.piggybank.services import CoinReturn
from apps.predictions.errors import (
    AlreadyPickedOtherAnswerError,
    InvalidAnswerError,
    InvalidPickAmountError,
    InvalidPredictionError,
    PickLimitReachedError,
    PredictionAlreadyFinishedError,
    PredictionLockedError,
    PredictionNotFoundError,
    PredictionNotOpenError,
    ResultFromMinigameError,
)
from apps.predictions.models import (
    ANSWER_MAX_LENGTH,
    MAX_ANSWERS,
    MIN_ANSWERS,
    QUESTION_MAX_LENGTH,
    RULES_MAX_LENGTH,
    Answer,
    Pick,
    Prediction,
)
from apps.predictions.rewards import PickAmount, calculate_resolve_outcome
from apps.realtime import broadcast
from apps.rooms.errors import RoomNotFoundError
from apps.rooms.models import Room
from apps.rooms.permissions import Role, can_view_room, require_room_role
from apps.sitesettings.models import SystemSettings
from apps.sitesettings.services import ensure_not_in_maintenance, get_system_settings

ACTIVE_STATE = "active"
PAST_STATE = "past"


@dataclass(frozen=True)
class PredictionDraft:
    """A new prediction's text and timer after cleaning and checking."""

    question: str
    answers: list[str]
    rules: str
    timer_seconds: int


@dataclass(frozen=True)
class PickResult:
    prediction_id: int
    pick: Pick
    balance: int


# --- Reading and locking ----------------------------------------------------


def get_visible_prediction(prediction_id: int) -> Prediction:
    """A prediction that isn't removed and whose room isn't deleted."""
    prediction = (
        Prediction.objects.select_related("room")
        .filter(pk=prediction_id, removed_at__isnull=True, room__deleted_at__isnull=True)
        .first()
    )
    if prediction is None:
        raise PredictionNotFoundError()
    return prediction


def get_viewable_prediction(*, user: User, prediction_id: int, viewer_is_admin: bool) -> Prediction:
    """
    A prediction this user may look at: anyone who can see its room. Private rooms answer
    "not found" to outsiders, like the room's list of predictions.
    """
    prediction = get_visible_prediction(prediction_id)
    if not can_view_room(user, prediction.room, viewer_is_admin=viewer_is_admin):
        raise RoomNotFoundError()
    return prediction


def get_prediction_with_answers(prediction_id: int) -> Prediction:
    """A fresh copy with answers, creator and minigame round, for building a response."""
    return (
        Prediction.objects.select_related("created_by", "minigame_round")
        .prefetch_related(Prefetch("answers", queryset=Answer.objects.order_by("order")))
        .get(pk=prediction_id)
    )


def lock_prediction(prediction_id: int) -> Prediction:
    """First lock of every prediction action. Must run inside a transaction."""
    prediction = (
        Prediction.objects.select_for_update().filter(pk=prediction_id, removed_at__isnull=True).first()
    )
    if prediction is None:
        raise PredictionNotFoundError()
    return prediction


def lock_room_of_prediction(prediction: Prediction) -> Room:
    """Second lock: the prediction's room. Predictions of deleted rooms are hidden."""
    room = Room.objects.select_for_update().get(pk=prediction.room_id)
    if room.is_deleted:
        raise PredictionNotFoundError()
    return room


def lock_open_predictions_in_room(room_id: int) -> list[Prediction]:
    """Lock every open prediction of a room, in id order (used when a room is deleted)."""
    return list(
        Prediction.objects.select_for_update()
        .filter(room_id=room_id, status=Prediction.Status.OPEN)
        .order_by("id")
    )


def room_predictions(room: Room, state: str, search: str = "") -> QuerySet[Prediction]:
    """
    Active (open, including locked) or past (resolved or cancelled) predictions, newest first.
    A search keeps only the predictions whose question contains the text (any letter case).
    """
    predictions = Prediction.objects.filter(room=room, removed_at__isnull=True)
    if state == ACTIVE_STATE:
        predictions = predictions.filter(status=Prediction.Status.OPEN)
    else:
        predictions = predictions.exclude(status=Prediction.Status.OPEN)

    search_text = search.strip()
    if search_text:
        predictions = predictions.filter(question__icontains=search_text)

    return (
        predictions.select_related("created_by", "minigame_round")
        .prefetch_related(Prefetch("answers", queryset=Answer.objects.order_by("order")))
        .order_by("-created_at", "-id")
    )


def my_picks_by_prediction_id(user: User, prediction_ids: list[int]) -> dict[int, Pick]:
    picks = Pick.objects.filter(user=user, prediction_id__in=prediction_ids)
    return {pick.prediction_id: pick for pick in picks}


def answer_totals(prediction_id: int) -> list[dict[str, int]]:
    """Running totals for the `pick_made` live update (no names, no balances)."""
    return list(
        Answer.objects.filter(prediction_id=prediction_id)
        .order_by("order")
        .values("id", "total_coins", "picker_count")
    )


# --- Limits -----------------------------------------------------------------


def is_new_account(user: User, system_settings: SystemSettings) -> bool:
    """Accounts younger than `new_account_days` get the lower pick limit (SECURITY.md section 6)."""
    new_account_age = timedelta(days=system_settings.new_account_days)
    return clock.now() - user.date_joined < new_account_age


def max_coins_per_prediction(user: User, system_settings: SystemSettings) -> int:
    """The most coins this user may have on one prediction, counting top-ups."""
    if is_new_account(user, system_settings):
        return system_settings.new_account_max_coins_per_pick
    return system_settings.max_coins_per_pick


# --- Creating ---------------------------------------------------------------


def clean_prediction_draft(
    *,
    question: str,
    answers: list[str],
    rules: str,
    timer_seconds: int,
    system_settings: SystemSettings,
) -> PredictionDraft:
    """Trim the text and check the limits from DATABASE.md section 6 and the timer settings."""
    cleaned_question = question.strip()
    if not cleaned_question:
        raise InvalidPredictionError("Please write a question.", details={"field": "question"})
    if len(cleaned_question) > QUESTION_MAX_LENGTH:
        raise InvalidPredictionError(
            f"Questions can be up to {QUESTION_MAX_LENGTH} characters.", details={"field": "question"}
        )

    cleaned_answers = [answer.strip() for answer in answers]
    if not MIN_ANSWERS <= len(cleaned_answers) <= MAX_ANSWERS:
        raise InvalidPredictionError(
            f"Add {MIN_ANSWERS} to {MAX_ANSWERS} answers.", details={"field": "answers"}
        )
    for answer in cleaned_answers:
        if not answer:
            raise InvalidPredictionError("Answers can't be empty.", details={"field": "answers"})
        if len(answer) > ANSWER_MAX_LENGTH:
            raise InvalidPredictionError(
                f"Answers can be up to {ANSWER_MAX_LENGTH} characters.", details={"field": "answers"}
            )
    different_answers = {answer.lower() for answer in cleaned_answers}
    if len(different_answers) != len(cleaned_answers):
        raise InvalidPredictionError("Each answer must be different.", details={"field": "answers"})

    cleaned_rules = rules.strip()
    if len(cleaned_rules) > RULES_MAX_LENGTH:
        raise InvalidPredictionError(
            f"Result rules can be up to {RULES_MAX_LENGTH} characters.", details={"field": "rules"}
        )

    shortest_timer = system_settings.prediction_timer_min_seconds
    longest_timer = system_settings.prediction_timer_max_seconds
    if not shortest_timer <= timer_seconds <= longest_timer:
        raise InvalidPredictionError(
            "That timer length isn't allowed.",
            details={"field": "timer_seconds", "min_seconds": shortest_timer, "max_seconds": longest_timer},
        )

    return PredictionDraft(
        question=cleaned_question,
        answers=cleaned_answers,
        rules=cleaned_rules,
        timer_seconds=timer_seconds,
    )


def create_prediction(
    *,
    user: User,
    room_id: int,
    question: str,
    answers: list[str],
    rules: str,
    timer_seconds: int,
) -> Prediction:
    """Create a prediction with its answers (owner or mod). Public rooms get AI text moderation."""
    ensure_not_in_maintenance()
    system_settings = get_system_settings()

    room = Room.objects.filter(pk=room_id, deleted_at__isnull=True).first()
    if room is None:
        raise RoomNotFoundError()
    require_room_role(user, room, Role.MOD)

    draft = clean_prediction_draft(
        question=question,
        answers=answers,
        rules=rules,
        timer_seconds=timer_seconds,
        system_settings=system_settings,
    )

    # The AI runs before the transaction, never while holding row locks.
    moderation = None
    if room.visibility == Room.Visibility.PUBLIC:
        texts_to_check = [draft.question, *draft.answers, draft.rules]
        moderation = moderation_services.check_public_text(author=user, texts=texts_to_check)

    with transaction.atomic():
        room = lock_room_for_new_prediction(user=user, room_id=room_id)
        prediction = add_prediction_to_locked_room(
            room=room, user=user, draft=draft, kind=Prediction.Kind.QUESTION
        )

        if moderation is not None and moderation.needs_review:
            moderation_services.add_flagged_content(
                kind=FlaggedContent.Kind.PREDICTION,
                author=user,
                text=describe_prediction_text(draft),
                room=room,
                prediction_id=prediction.pk,
            )
    return prediction


def lock_room_for_new_prediction(*, user: User, room_id: int) -> Room:
    """
    First lock when making a prediction: it has no row to lock yet, so the room comes
    first. Must run inside a transaction. Checks the user is still an owner or mod.

    If the room is deleted at this exact moment, the prediction is left open in a
    deleted room with no picks; refund_overdue_predictions() tidies those up.
    """
    room = Room.objects.select_for_update().filter(pk=room_id, deleted_at__isnull=True).first()
    if room is None:
        raise RoomNotFoundError()
    require_room_role(user, room, Role.MOD)
    return room


def add_prediction_to_locked_room(*, room: Room, user: User, draft: PredictionDraft, kind: str) -> Prediction:
    """
    Save a checked prediction and its answers, and tell the room once it's saved. The
    caller holds the room lock (lock_room_for_new_prediction) inside a transaction.
    """
    prediction = Prediction.objects.create(
        room=room,
        created_by=user,
        kind=kind,
        question=draft.question,
        rules=draft.rules,
        locks_at=clock.now() + timedelta(seconds=draft.timer_seconds),
    )
    new_answers = [
        Answer(prediction=prediction, text=answer_text, order=answer_order)
        for answer_order, answer_text in enumerate(draft.answers)
    ]
    Answer.objects.bulk_create(new_answers)

    broadcast.send_room_event_after_commit(room.pk, "prediction_created", {"prediction_id": prediction.pk})
    return prediction


def describe_prediction_text(draft: PredictionDraft) -> str:
    """All of a prediction's text in one block, for the admin review queue."""
    answer_lines = "\n".join(f"- {answer}" for answer in draft.answers)
    text = f"Question: {draft.question}\nAnswers:\n{answer_lines}"
    if draft.rules:
        text += f"\nRules: {draft.rules}"
    return text


# --- Picks ------------------------------------------------------------------


def make_pick(*, user: User, prediction_id: int, answer_id: int, amount: int) -> PickResult:
    """
    Place a pick, or add coins to my pick (BACKEND.md section 5, SECURITY.md section 5).

    - One answer per user per prediction. Predicting again adds to the same answer.
    - Rejected once the server time reaches `locks_at`.
    - The coins-per-pick limit counts the total on this prediction, top-ups included.
    """
    ensure_not_in_maintenance()
    if amount <= 0:
        raise InvalidPickAmountError()
    system_settings = get_system_settings()
    pick_limit = max_coins_per_prediction(user, system_settings)

    with transaction.atomic():
        # 1. The prediction first. Its status and lock time are checked while
        #    holding the lock, so a cancel or resolve can't run at the same time.
        prediction = lock_prediction(prediction_id)
        # 2. Then the room: membership, and a room deleted at the same moment.
        room = lock_room_of_prediction(prediction)
        require_room_role(user, room, Role.MEMBER)

        if prediction.status != Prediction.Status.OPEN:
            raise PredictionNotOpenError()
        # Server time, never the browser's clock (SECURITY.md section 5).
        if clock.now() >= prediction.locks_at:
            raise PredictionLockedError()

        answer = Answer.objects.filter(pk=answer_id, prediction=prediction).first()
        if answer is None:
            raise InvalidAnswerError()

        pick = Pick.objects.filter(prediction=prediction, user=user).first()
        if prediction.kind == Prediction.Kind.MINIGAME:
            minigame_round = getattr(prediction, "minigame_round", None)
            if minigame_round is not None and minigame_round.game == PIG_FART_KEY:
                if pick is not None:
                    raise InvalidPickAmountError("You've already joined this game.")
                answer = prediction.answers.filter(picker_count=0).order_by("order").first()
                if answer is None:
                    raise InvalidPickAmountError("This game is full.")

        if pick is not None and pick.answer_id != answer.pk:
            raise AlreadyPickedOtherAnswerError(details={"answer_id": pick.answer_id})

        already_put_in = pick.amount if pick is not None else 0
        if already_put_in + amount > pick_limit:
            raise pick_limit_error(
                pick_limit=pick_limit,
                already_put_in=already_put_in,
                is_new_account=is_new_account(user, system_settings),
            )

        # 3. Last, the piggy bank. Raises NotEnoughCoinsError, which undoes everything.
        piggy_bank = piggybank_services.spend_coins_on_pick(
            user_id=user.pk, amount=amount, prediction_id=prediction.pk
        )

        is_first_pick = pick is None
        if is_first_pick:
            pick = Pick.objects.create(prediction=prediction, answer=answer, user=user, amount=amount)
        else:
            pick.amount += amount
            pick.save(update_fields=["amount", "updated_at"])

        new_picker_count = 1 if is_first_pick else 0
        Answer.objects.filter(pk=answer.pk).update(
            total_coins=F("total_coins") + amount,
            picker_count=F("picker_count") + new_picker_count,
        )

        broadcast.send_room_event_after_commit(
            room.pk,
            "pick_made",
            {"prediction_id": prediction.pk, "answers": answer_totals(prediction.pk)},
        )
    return PickResult(prediction_id=prediction.pk, pick=pick, balance=piggy_bank.balance)


def pick_limit_error(*, pick_limit: int, already_put_in: int, is_new_account: bool) -> PickLimitReachedError:
    most_you_can_add = max(pick_limit - already_put_in, 0)
    if is_new_account:
        message = f"New accounts can put up to {pick_limit} coins on one prediction."
    else:
        message = f"You can put up to {pick_limit} coins on one prediction."
    if already_put_in > 0:
        message += f" You can add {most_you_can_add} more."
    return PickLimitReachedError(
        message,
        details={
            "limit": pick_limit,
            "already_put_in": already_put_in,
            "most_you_can_add": most_you_can_add,
            "is_new_account": is_new_account,
        },
    )


# --- Lock, resolve, cancel --------------------------------------------------


def lock_prediction_now(*, user: User, prediction_id: int) -> Prediction:
    """'Lock now' (owner or mod): picks stop right away. Locking twice does nothing."""
    with transaction.atomic():
        prediction = lock_prediction(prediction_id)
        room = lock_room_of_prediction(prediction)
        require_room_role(user, room, Role.MOD)
        if prediction.status != Prediction.Status.OPEN:
            raise PredictionAlreadyFinishedError()

        current_time = clock.now()
        if current_time >= prediction.locks_at:
            return prediction

        prediction.locks_at = current_time
        prediction.save(update_fields=["locks_at"])
        broadcast.send_room_event_after_commit(
            room.pk,
            "prediction_locked",
            {"prediction_id": prediction.pk, "locks_at": prediction.locks_at},
        )
    return prediction


def resolve_prediction(*, user: User, prediction_id: int, correct_answer_id: int) -> Prediction:
    """
    Pick the correct answer (owner or mod) and give out rewards, all in one
    transaction and only once. Rewards use the integer math in rewards.py.
    """
    with transaction.atomic():
        prediction = lock_prediction(prediction_id)
        room = lock_room_of_prediction(prediction)
        require_room_role(user, room, Role.MOD)
        # Resolve and cancel only work once (SECURITY.md section 5, "One-time actions").
        if prediction.status != Prediction.Status.OPEN:
            raise PredictionAlreadyFinishedError()
        # A minigame's result comes from playing it (MINIGAMES.md section 2).
        if prediction.kind == Prediction.Kind.MINIGAME:
            raise ResultFromMinigameError()

        correct_answer = Answer.objects.filter(pk=correct_answer_id, prediction=prediction).first()
        if correct_answer is None:
            raise InvalidAnswerError()

        resolve_locked_prediction(
            prediction=prediction, room=room, correct_answer=correct_answer, resolved_by=user
        )
    return prediction


def resolve_locked_prediction(
    *,
    prediction: Prediction,
    room: Room,
    correct_answer: Answer,
    resolved_by: User | None,
    minigame_game: str | None = None,
) -> None:
    """
    Give out rewards for `correct_answer` and mark the prediction resolved.

    The caller holds the prediction and room locks inside a transaction, and checked
    the prediction is open. `resolved_by` is empty when a minigame gave the result.
    """
    current_time = clock.now()
    # Resolving before the timer ends locks the prediction first (BACKEND.md section 5).
    if current_time < prediction.locks_at:
        prediction.locks_at = current_time

    picks = list(prediction.picks.all())
    pick_amounts = [
        PickAmount(
            pick_id=pick.pk,
            answer_id=pick.answer_id,
            amount=pick.amount,
            created_at=pick.created_at,
        )
        for pick in picks
    ]
    outcome = calculate_resolve_outcome(pick_amounts, correct_answer.pk)
    ledger_reason = CoinLedger.Reason.REFUND if outcome.is_refund else CoinLedger.Reason.REWARD

    coin_returns = []
    for pick in picks:
        pick.reward = outcome.coins_by_pick_id[pick.pk]
        coin_returns.append(
            CoinReturn(
                user_id=pick.user_id,
                amount=pick.reward,
                reason=ledger_reason,
                prediction_id=prediction.pk,
            )
        )
    Pick.objects.bulk_update(picks, ["reward"])
    piggybank_services.give_back_coins(coin_returns)

    prediction.status = Prediction.Status.RESOLVED
    prediction.correct_answer = correct_answer
    prediction.resolved_by = resolved_by
    prediction.resolved_at = current_time
    prediction.save(update_fields=["status", "correct_answer", "resolved_by", "resolved_at", "locks_at"])
    broadcast.send_room_event_after_commit(
        room.pk,
        "prediction_resolved",
        {
            "prediction_id": prediction.pk,
            # Identify games with their own result scene so the app can skip the replay dialog.
            "kind": prediction.kind,
            **({"minigame_game": minigame_game} if minigame_game is not None else {}),
            "correct_answer_id": correct_answer.pk,
            "was_refunded": outcome.is_refund,
        },
    )


def cancel_locked_prediction(
    prediction: Prediction,
    *,
    cancelled_by: User | None,
    cancel_reason: str,
) -> list[CoinReturn]:
    """
    Mark an open prediction cancelled and return the refunds to pay.

    The caller holds the prediction and room locks, checked the status is open,
    pays the refunds once with piggybank_services.give_back_coins() and sends
    the live update.
    """
    picks = list(prediction.picks.all())
    refunds = []
    for pick in picks:
        pick.reward = pick.amount
        refunds.append(
            CoinReturn(
                user_id=pick.user_id,
                amount=pick.amount,
                reason=CoinLedger.Reason.REFUND,
                prediction_id=prediction.pk,
            )
        )
    Pick.objects.bulk_update(picks, ["reward"])

    prediction.status = Prediction.Status.CANCELLED
    prediction.cancelled_by = cancelled_by
    prediction.cancelled_at = clock.now()
    prediction.cancel_reason = cancel_reason
    prediction.save(update_fields=["status", "cancelled_by", "cancelled_at", "cancel_reason"])
    return refunds


def cancel_prediction(*, user: User, prediction_id: int) -> Prediction:
    """Cancel and refund everyone (owner or mod). Works once."""
    with transaction.atomic():
        prediction = lock_prediction(prediction_id)
        room = lock_room_of_prediction(prediction)
        require_room_role(user, room, Role.MOD)
        if prediction.status != Prediction.Status.OPEN:
            raise PredictionAlreadyFinishedError()

        refunds = cancel_locked_prediction(
            prediction, cancelled_by=user, cancel_reason=Prediction.CancelReason.MOD
        )
        piggybank_services.give_back_coins(refunds)
        send_prediction_cancelled_event(prediction)
    return prediction


def cancel_prediction_as_admin(*, admin: User, prediction_id: int) -> Prediction:
    """
    Moderation: cancel and refund. adminpanel/services.py checks admin rights
    and writes the audit log in the same transaction.
    """
    with transaction.atomic():
        prediction = lock_prediction(prediction_id)
        lock_room_of_prediction(prediction)
        if prediction.status != Prediction.Status.OPEN:
            raise PredictionAlreadyFinishedError()

        refunds = cancel_locked_prediction(
            prediction, cancelled_by=admin, cancel_reason=Prediction.CancelReason.ADMIN
        )
        piggybank_services.give_back_coins(refunds)
        send_prediction_cancelled_event(prediction)
    return prediction


def remove_prediction_as_admin(*, admin: User, prediction_id: int) -> Prediction:
    """
    Moderation: cancel and refund if still open, then hide it everywhere.
    Rewards already given out stay (BACKEND.md section 5).
    """
    with transaction.atomic():
        prediction = lock_prediction(prediction_id)
        room = Room.objects.select_for_update().get(pk=prediction.room_id)

        if prediction.status == Prediction.Status.OPEN:
            refunds = cancel_locked_prediction(
                prediction, cancelled_by=admin, cancel_reason=Prediction.CancelReason.ADMIN
            )
            piggybank_services.give_back_coins(refunds)

        prediction.removed_at = clock.now()
        prediction.save(update_fields=["removed_at"])
        if not room.is_deleted:
            broadcast.send_room_event_after_commit(
                room.pk, "prediction_removed", {"prediction_id": prediction.pk}
            )
    return prediction


def send_prediction_cancelled_event(prediction: Prediction) -> None:
    broadcast.send_room_event_after_commit(
        prediction.room_id,
        "prediction_cancelled",
        {"prediction_id": prediction.pk, "cancel_reason": prediction.cancel_reason},
    )


# --- Forgotten predictions --------------------------------------------------


def predictions_to_refund_automatically(
    *, room_id: int | None = None, user_id: int | None = None
) -> QuerySet[Prediction]:
    """
    Open predictions that should be refunded now:
    - forgotten ones, still open `overdue_refund_days` after they locked
    - ones left open in a deleted room
    """
    overdue_days = get_system_settings().overdue_refund_days
    overdue_if_locked_before = clock.now() - timedelta(days=overdue_days)

    predictions = Prediction.objects.filter(status=Prediction.Status.OPEN).filter(
        Q(kind=Prediction.Kind.QUESTION, locks_at__lte=overdue_if_locked_before)
        | Q(room__deleted_at__isnull=False)
    )
    if room_id is not None:
        predictions = predictions.filter(room_id=room_id)
    if user_id is not None:
        predictions = predictions.filter(picks__user_id=user_id)
    return predictions


def refund_overdue_predictions(*, room_id: int | None = None, user_id: int | None = None) -> int:
    """
    Cancel and refund forgotten predictions. Returns how many were refunded.

    V1 has no background jobs, so this runs when a room's predictions load, when
    someone with a pick in one loads /me or /piggybank, and from
    `python manage.py refund_overdue_predictions` (BACKEND.md section 5).
    Each prediction gets its own short transaction.
    """
    prediction_ids = list(
        predictions_to_refund_automatically(room_id=room_id, user_id=user_id)
        .order_by("id")
        .values_list("id", flat=True)
        .distinct()
    )
    refunded_count = 0
    for prediction_id in prediction_ids:
        if refund_one_forgotten_prediction(prediction_id):
            refunded_count += 1
    return refunded_count


def refund_one_forgotten_prediction(prediction_id: int) -> bool:
    """Refund one prediction if it is still open and overdue (or in a deleted room)."""
    overdue_days = get_system_settings().overdue_refund_days

    with transaction.atomic():
        prediction = (
            Prediction.objects.select_for_update()
            .filter(pk=prediction_id, status=Prediction.Status.OPEN)
            .first()
        )
        if prediction is None:
            # Someone resolved or cancelled it in the meantime.
            return False
        room = Room.objects.select_for_update().get(pk=prediction.room_id)

        overdue_if_locked_before = clock.now() - timedelta(days=overdue_days)
        if room.is_deleted:
            cancel_reason = Prediction.CancelReason.ROOM_DELETED
        elif prediction.kind == Prediction.Kind.QUESTION and prediction.locks_at <= overdue_if_locked_before:
            cancel_reason = Prediction.CancelReason.OVERDUE
        else:
            return False

        refunds = cancel_locked_prediction(prediction, cancelled_by=None, cancel_reason=cancel_reason)
        piggybank_services.give_back_coins(refunds)
        if not room.is_deleted:
            send_prediction_cancelled_event(prediction)
    return True
