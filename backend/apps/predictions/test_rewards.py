"""Reward math tests (BACKEND.md section 3, "Reward formula"). No database needed."""

from datetime import UTC, datetime, timedelta

from apps.predictions.rewards import PickAmount, calculate_resolve_outcome

CORRECT_ANSWER_ID = 1
WRONG_ANSWER_ID = 2
OTHER_WRONG_ANSWER_ID = 3
FIRST_PICK_TIME = datetime(2026, 11, 1, 12, 0, tzinfo=UTC)


def make_pick_amount(pick_id: int, answer_id: int, amount: int, minutes_after_first: int = 0) -> PickAmount:
    return PickAmount(
        pick_id=pick_id,
        answer_id=answer_id,
        amount=amount,
        created_at=FIRST_PICK_TIME + timedelta(minutes=minutes_after_first),
    )


def test_reward_share_uses_integer_math_seven_of_ten_with_seven_hundred_other_coins_gives_490() -> None:
    picks = [
        make_pick_amount(pick_id=1, answer_id=CORRECT_ANSWER_ID, amount=7),
        make_pick_amount(pick_id=2, answer_id=CORRECT_ANSWER_ID, amount=3),
        make_pick_amount(pick_id=3, answer_id=WRONG_ANSWER_ID, amount=700),
    ]

    outcome = calculate_resolve_outcome(picks, CORRECT_ANSWER_ID)

    share_of_first_pick = outcome.coins_by_pick_id[1] - 7
    assert share_of_first_pick == 490
    assert outcome.coins_by_pick_id[2] == 3 + 210
    assert outcome.coins_by_pick_id[3] == 0
    assert outcome.is_refund is False


def test_rewards_always_add_up_to_the_whole_coin_pool() -> None:
    picks = [
        make_pick_amount(pick_id=1, answer_id=CORRECT_ANSWER_ID, amount=13),
        make_pick_amount(pick_id=2, answer_id=CORRECT_ANSWER_ID, amount=29, minutes_after_first=1),
        make_pick_amount(pick_id=3, answer_id=CORRECT_ANSWER_ID, amount=8, minutes_after_first=2),
        make_pick_amount(pick_id=4, answer_id=WRONG_ANSWER_ID, amount=101, minutes_after_first=3),
        make_pick_amount(pick_id=5, answer_id=OTHER_WRONG_ANSWER_ID, amount=57, minutes_after_first=4),
    ]
    total_coin_pool = sum(pick.amount for pick in picks)

    outcome = calculate_resolve_outcome(picks, CORRECT_ANSWER_ID)

    assert sum(outcome.coins_by_pick_id.values()) == total_coin_pool


def test_leftover_coin_goes_to_the_biggest_remainder_first() -> None:
    # Correct pool 7, other pool 10: shares are 50//7 = 7 (remainder 1) and 20//7 = 2 (remainder 6).
    picks = [
        make_pick_amount(pick_id=1, answer_id=CORRECT_ANSWER_ID, amount=5),
        make_pick_amount(pick_id=2, answer_id=CORRECT_ANSWER_ID, amount=2, minutes_after_first=1),
        make_pick_amount(pick_id=3, answer_id=WRONG_ANSWER_ID, amount=10, minutes_after_first=2),
    ]

    outcome = calculate_resolve_outcome(picks, CORRECT_ANSWER_ID)

    assert outcome.coins_by_pick_id[1] == 5 + 7
    assert outcome.coins_by_pick_id[2] == 2 + 3


def test_leftover_coin_tie_goes_to_the_bigger_pick() -> None:
    # Correct pool 4, other pool 2: shares 2//4 = 0 (remainder 2) and 6//4 = 1 (remainder 2).
    picks = [
        make_pick_amount(pick_id=1, answer_id=CORRECT_ANSWER_ID, amount=1),
        make_pick_amount(pick_id=2, answer_id=CORRECT_ANSWER_ID, amount=3, minutes_after_first=1),
        make_pick_amount(pick_id=3, answer_id=WRONG_ANSWER_ID, amount=2, minutes_after_first=2),
    ]

    outcome = calculate_resolve_outcome(picks, CORRECT_ANSWER_ID)

    assert outcome.coins_by_pick_id[1] == 1
    assert outcome.coins_by_pick_id[2] == 3 + 2


def test_leftover_coin_tie_with_equal_picks_goes_to_the_earlier_pick() -> None:
    picks = [
        make_pick_amount(pick_id=7, answer_id=CORRECT_ANSWER_ID, amount=1, minutes_after_first=5),
        make_pick_amount(pick_id=8, answer_id=CORRECT_ANSWER_ID, amount=1, minutes_after_first=1),
        make_pick_amount(pick_id=9, answer_id=WRONG_ANSWER_ID, amount=1, minutes_after_first=6),
    ]

    outcome = calculate_resolve_outcome(picks, CORRECT_ANSWER_ID)

    assert outcome.coins_by_pick_id[8] == 2
    assert outcome.coins_by_pick_id[7] == 1


def test_minigame_refunds_everyone_when_nobody_picked_the_correct_answer() -> None:
    picks = [
        make_pick_amount(pick_id=1, answer_id=WRONG_ANSWER_ID, amount=40),
        make_pick_amount(pick_id=2, answer_id=OTHER_WRONG_ANSWER_ID, amount=60),
    ]

    outcome = calculate_resolve_outcome(picks, CORRECT_ANSWER_ID, refund_without_winners=True)

    assert outcome.is_refund is True
    assert outcome.coins_by_pick_id == {1: 40, 2: 60}


def test_everyone_is_refunded_when_only_one_answer_has_picks() -> None:
    picks = [
        make_pick_amount(pick_id=1, answer_id=CORRECT_ANSWER_ID, amount=40),
        make_pick_amount(pick_id=2, answer_id=CORRECT_ANSWER_ID, amount=60),
    ]

    outcome = calculate_resolve_outcome(picks, CORRECT_ANSWER_ID)

    assert outcome.is_refund is True
    assert outcome.coins_by_pick_id == {1: 40, 2: 60}
