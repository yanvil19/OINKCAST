"""Pagination tests: which items a page has, and pages past the end."""

import pytest
from django.db.models import QuerySet

from apps.accounts.models import User
from apps.common.pagination import PageParams, paginate


@pytest.fixture
def five_players(make_user) -> QuerySet[User]:
    for number in range(1, 6):
        make_user(username=f"player_{number}")
    return User.objects.order_by("id")


def usernames(players: list[User]) -> list[str]:
    return [player.username for player in players]


def test_a_page_only_has_its_own_items(five_players) -> None:
    page = paginate(five_players, PageParams(page=2, page_size=2))

    assert usernames(page.items) == ["player_3", "player_4"]
    assert page.count == 5
    assert page.page == 2


def test_the_last_page_has_what_is_left(five_players) -> None:
    page = paginate(five_players, PageParams(page=3, page_size=2))

    assert usernames(page.items) == ["player_5"]


@pytest.mark.parametrize("page_past_the_end", [4, 10**30])
def test_a_page_past_the_end_gives_the_last_page(five_players, page_past_the_end) -> None:
    page = paginate(five_players, PageParams(page=page_past_the_end, page_size=2))

    assert usernames(page.items) == ["player_5"]
    assert page.page == 3


def test_an_empty_list_has_one_empty_page(db) -> None:
    page = paginate(User.objects.none(), PageParams(page=7))

    assert page.items == []
    assert page.count == 0
    assert page.page == 1
