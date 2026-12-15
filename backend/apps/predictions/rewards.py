"""
Reward math (BACKEND.md section 3, "Reward formula").

Pure functions with no database access, so they are easy to test.

    share  = coins_put_in * other_pool // correct_pool
    reward = coins_put_in + share

Integer math only, multiplying before dividing. Coins left over from rounding
down go out one coin each by the largest remainder method, so the rewards always
add up to the whole coin pool when there is a winning pick.
"""

from dataclasses import dataclass
from datetime import datetime


@dataclass(frozen=True)
class PickAmount:
    """The facts about one pick that the reward math needs."""

    pick_id: int
    answer_id: int
    amount: int
    created_at: datetime


@dataclass(frozen=True)
class ResolveOutcome:
    """
    How many coins each pick gets back. Wrong picks get 0.
    `is_refund` is True when everyone simply gets their own coins back.
    """

    coins_by_pick_id: dict[int, int]
    is_refund: bool


def is_legacy_refund_outcome(coins_by_answer_id: dict[int, int], correct_answer_id: int) -> bool:
    """
    Everyone is refunded when nobody picked the correct answer, or when only one
    answer has picks (there's no other pool to share). BACKEND.md section 3.
    """
    correct_pool_total = coins_by_answer_id.get(correct_answer_id, 0)
    answers_with_picks = [answer_id for answer_id, coins in coins_by_answer_id.items() if coins > 0]
    nobody_picked_correct_answer = correct_pool_total == 0
    only_one_answer_has_picks = len(answers_with_picks) <= 1
    return nobody_picked_correct_answer or only_one_answer_has_picks


def refund_everyone(picks: list[PickAmount]) -> ResolveOutcome:
    coins_by_pick_id = {pick.pick_id: pick.amount for pick in picks}
    return ResolveOutcome(coins_by_pick_id=coins_by_pick_id, is_refund=True)


def calculate_resolve_outcome(
    picks: list[PickAmount], correct_answer_id: int, *, refund_without_winners: bool = False
) -> ResolveOutcome:
    """Work out every pick's reward when `correct_answer_id` is the result."""
    coins_by_answer_id: dict[int, int] = {}
    for pick in picks:
        coins_by_answer_id[pick.answer_id] = coins_by_answer_id.get(pick.answer_id, 0) + pick.amount

    correct_pool_total = coins_by_answer_id.get(correct_answer_id, 0)
    if correct_pool_total == 0:
        if refund_without_winners:
            return refund_everyone(picks)
        return ResolveOutcome(coins_by_pick_id={pick.pick_id: 0 for pick in picks}, is_refund=False)

    other_pool_total = sum(coins_by_answer_id.values()) - correct_pool_total
    if other_pool_total == 0:
        return refund_everyone(picks)

    correct_picks = [pick for pick in picks if pick.answer_id == correct_answer_id]

    # Each correct pick's share of the other answers' coins, rounded down.
    share_by_pick_id: dict[int, int] = {}
    remainder_by_pick_id: dict[int, int] = {}
    for pick in correct_picks:
        share_times_correct_pool = pick.amount * other_pool_total
        share_by_pick_id[pick.pick_id] = share_times_correct_pool // correct_pool_total
        remainder_by_pick_id[pick.pick_id] = share_times_correct_pool % correct_pool_total

    leftover_coins = other_pool_total - sum(share_by_pick_id.values())
    picks_in_leftover_order = sort_picks_for_leftover_coins(correct_picks, remainder_by_pick_id)
    for pick in picks_in_leftover_order[:leftover_coins]:
        share_by_pick_id[pick.pick_id] += 1

    coins_by_pick_id = {pick.pick_id: 0 for pick in picks}
    for pick in correct_picks:
        coins_by_pick_id[pick.pick_id] = pick.amount + share_by_pick_id[pick.pick_id]
    return ResolveOutcome(coins_by_pick_id=coins_by_pick_id, is_refund=False)


def sort_picks_for_leftover_coins(
    correct_picks: list[PickAmount], remainder_by_pick_id: dict[int, int]
) -> list[PickAmount]:
    """
    Largest remainder first. Ties go to the bigger pick, then the earlier pick
    (then the lower pick id, so the order is always the same).
    """

    def leftover_priority(pick: PickAmount) -> tuple[int, int, datetime, int]:
        biggest_remainder_first = -remainder_by_pick_id[pick.pick_id]
        bigger_pick_first = -pick.amount
        return (biggest_remainder_first, bigger_pick_first, pick.created_at, pick.pick_id)

    return sorted(correct_picks, key=leftover_priority)
