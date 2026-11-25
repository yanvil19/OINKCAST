"""Profile frame tests: saving, the AI check, who sees what, reports, admin review and deletion."""

from typing import Any

import pytest
from django.db import IntegrityError, connection, transaction
from django.http import HttpResponse
from django.test import Client
from django.test.utils import CaptureQueriesContext

from apps.accounts import services as account_services
from apps.accounts.models import User
from apps.adminpanel import services as admin_services
from apps.adminpanel.models import AdminAuditLog
from apps.ai import services as ai_services
from apps.ai.client import AIUnavailableError
from apps.ai.models import AIUsage
from apps.common import rate_limits
from apps.cosmetics.catalog import DEFAULT_PALETTE, FREE_FRAME_SIZE
from apps.cosmetics.errors import DesignNotFoundError
from apps.frames import services as frame_services
from apps.frames.models import ProfileFrame
from apps.moderation.models import Report
from apps.rooms.models import Room
from conftest import owner_of

PINK = DEFAULT_PALETTE.colors[0].hex
PIXEL_COUNT = FREE_FRAME_SIZE * FREE_FRAME_SIZE

AI_ALLOWED = {"verdict": "allowed", "reason": ""}
AI_FLAGGED = {"verdict": "flagged", "reason": "Looks like a rude gesture"}


def stripe_pixels(row: int) -> list[str | None]:
    """A pink stripe across one row."""
    pixels: list[str | None] = [None] * PIXEL_COUNT
    for column in range(FREE_FRAME_SIZE):
        pixels[row * FREE_FRAME_SIZE + column] = PINK
    return pixels


FIRST_PIXELS = stripe_pixels(row=2)
OTHER_PIXELS = stripe_pixels(row=0)


def save_frame(user: User, pixels: list[str | None] | None = None) -> ProfileFrame:
    return frame_services.save_frame(user=user, size=FREE_FRAME_SIZE, pixels=pixels or FIRST_PIXELS)


def put_frame(client: Client, pixels: list[Any], size: int = FREE_FRAME_SIZE) -> HttpResponse:
    return client.put("/api/me/frame", {"size": size, "pixels": pixels}, content_type="application/json")


def shown_pixels(user: User) -> list[str | None] | None:
    """The pixels other players see, or None for the default frame."""
    frame = frame_services.visible_frame(User.objects.get(pk=user.pk))
    return frame["pixels"] if frame is not None else None


# --- Saving -----------------------------------------------------------------


def test_players_save_their_own_frame(make_user, fake_ai, api_client) -> None:
    fake_ai(AI_ALLOWED)
    player = make_user()

    response = put_frame(api_client(player), FIRST_PIXELS)

    assert response.status_code == 200
    assert response.json()["status"] == "approved"
    assert shown_pixels(player) == FIRST_PIXELS


def test_visitors_cannot_save_a_frame(client: Client, db: Any) -> None:
    response = put_frame(client, FIRST_PIXELS)

    assert response.status_code == 401
    assert ProfileFrame.objects.count() == 0


def test_saving_again_changes_the_same_frame(make_user, fake_ai) -> None:
    fake_ai(AI_ALLOWED)
    player = make_user()
    save_frame(player)

    save_frame(player, OTHER_PIXELS)

    assert ProfileFrame.objects.get(user=player).pixels == OTHER_PIXELS


def test_saving_my_frame_leaves_other_players_alone(make_user, fake_ai) -> None:
    fake_ai(AI_ALLOWED)
    player = make_user()
    other_player = make_user()
    save_frame(other_player)

    save_frame(player, OTHER_PIXELS)

    assert shown_pixels(other_player) == FIRST_PIXELS


@pytest.mark.parametrize(
    "pixels",
    [
        ["#00FF00"] * PIXEL_COUNT,
        [PINK] * (PIXEL_COUNT - 1),
        [PINK] * (PIXEL_COUNT + 1),
        [None] * PIXEL_COUNT,
        ["javascript:alert(1)"] * PIXEL_COUNT,
    ],
    ids=["unknown color", "too few pixels", "too many pixels", "empty", "not a color"],
)
def test_frames_that_break_the_drawing_rules_are_refused(
    make_user, fake_ai, api_client, pixels: list[Any]
) -> None:
    calls = fake_ai(AI_ALLOWED)

    response = put_frame(api_client(make_user()), pixels)

    assert response.status_code in (400, 422)
    assert calls == []
    assert ProfileFrame.objects.count() == 0


def test_saving_frames_is_rate_limited(make_user, api_client) -> None:
    client = api_client(make_user())
    for _save in range(rate_limits.SAVE_FRAME.limit):
        put_frame(client, FIRST_PIXELS)

    response = put_frame(client, FIRST_PIXELS)

    assert response.status_code == 429


# --- AI check ---------------------------------------------------------------


def test_the_ai_looks_at_the_picture_of_the_frame(make_user, fake_ai) -> None:
    calls = fake_ai(AI_ALLOWED)
    player = make_user()

    save_frame(player)

    assert calls[0]["png_image"].startswith(b"\x89PNG")
    use = AIUsage.objects.get()
    assert (use.user, use.feature) == (player, AIUsage.Feature.FRAME_CHECK)


def test_flagged_frames_wait_for_an_admin(make_user, fake_ai) -> None:
    fake_ai(AI_FLAGGED)
    player = make_user()

    frame = save_frame(player)

    assert frame.status == ProfileFrame.Status.PENDING_REVIEW
    assert frame.ai_flag_reason == "Looks like a rude gesture"
    assert shown_pixels(player) is None


def test_frames_wait_for_an_admin_when_the_ai_is_down(make_user, fake_ai) -> None:
    fake_ai(AIUnavailableError("timeout"))
    player = make_user()

    frame = save_frame(player)

    assert frame.status == ProfileFrame.Status.PENDING_REVIEW
    assert shown_pixels(player) is None


def test_frames_wait_for_an_admin_when_ai_is_off(make_user) -> None:
    frame = save_frame(make_user())

    assert frame.status == ProfileFrame.Status.PENDING_REVIEW


def test_an_edit_that_waits_keeps_the_last_frame(make_user, fake_ai) -> None:
    fake_ai(AI_ALLOWED)
    player = make_user()
    save_frame(player)
    fake_ai(AI_FLAGGED)

    save_frame(player, OTHER_PIXELS)

    assert shown_pixels(player) == FIRST_PIXELS


# --- Who sees what ----------------------------------------------------------


def test_players_see_their_newest_frame_and_the_one_others_see(make_user, fake_ai, api_client) -> None:
    fake_ai(AI_ALLOWED)
    player = make_user()
    save_frame(player)
    fake_ai(AI_FLAGGED)
    save_frame(player, OTHER_PIXELS)

    me = api_client(player).get("/api/me").json()

    assert me["frame"] == {"size": FREE_FRAME_SIZE, "pixels": FIRST_PIXELS}
    assert me["my_frame_design"]["pixels"] == OTHER_PIXELS
    assert me["my_frame_design"]["status"] == "pending_review"


def test_players_start_with_the_default_frame(make_user, api_client) -> None:
    me = api_client(make_user()).get("/api/me").json()

    assert me["frame"] is None
    assert me["my_frame_design"] is None


def test_the_member_list_shows_frames_everyone_may_see(make_user, make_room, fake_ai, api_client) -> None:
    approved_player = make_user(username="approved")
    waiting_player = make_user(username="waiting")
    room = make_room(members=(approved_player, waiting_player))
    fake_ai(AI_ALLOWED)
    save_frame(approved_player)
    fake_ai(AI_FLAGGED)
    save_frame(waiting_player)

    members = api_client(approved_player).get(f"/api/rooms/{room.pk}/members").json()["items"]

    frames_by_name = {member["user"]["username"]: member["frame"] for member in members}
    assert frames_by_name["approved"] == {"size": FREE_FRAME_SIZE, "pixels": FIRST_PIXELS}
    assert frames_by_name["waiting"] is None


def test_the_member_list_needs_the_same_queries_for_more_members(
    make_user, make_room, fake_ai, api_client
) -> None:
    fake_ai(AI_ALLOWED)
    small_room = make_room(members=(make_user(),))
    members = tuple(make_user() for _member in range(5))
    for member in members:
        save_frame(member)
    big_room = make_room(owner=owner_of(small_room), members=members)
    client = api_client(owner_of(small_room))
    client.get(f"/api/rooms/{small_room.pk}/members")

    with CaptureQueriesContext(connection) as small_room_queries:
        client.get(f"/api/rooms/{small_room.pk}/members")
    with CaptureQueriesContext(connection) as big_room_queries:
        client.get(f"/api/rooms/{big_room.pk}/members")

    assert len(big_room_queries) == len(small_room_queries)


# --- Reports ----------------------------------------------------------------


def report_frame(client: Client, room: Room, user: User) -> HttpResponse:
    return client.post(
        f"/api/rooms/{room.pk}/members/{user.pk}/frame/report",
        {"reason": "inappropriate", "details": "  Not nice  "},
        content_type="application/json",
    )


def test_members_report_a_frame_and_it_is_kept_as_they_saw_it(
    make_user, make_room, fake_ai, api_client
) -> None:
    fake_ai(AI_ALLOWED)
    player, reporter = make_user(), make_user()
    room = make_room(members=(player, reporter))
    save_frame(player)

    response = report_frame(api_client(reporter), room, player)
    save_frame(player, OTHER_PIXELS)

    assert response.status_code == 200
    report = Report.objects.get()
    assert (report.target, report.reported_user, report.room) == ("profile_frame", player, room)
    assert (report.design_size, report.design_pixels) == (FREE_FRAME_SIZE, FIRST_PIXELS)
    assert report.details == "Not nice"


def test_the_same_frame_is_reported_once_whichever_room_it_was_seen_in(
    make_user, make_room, fake_ai, api_client
) -> None:
    fake_ai(AI_ALLOWED)
    player, reporter = make_user(), make_user()
    first_room = make_room(members=(player, reporter))
    second_room = make_room(members=(player, reporter))
    save_frame(player)
    report_frame(api_client(reporter), first_room, player)

    response = report_frame(api_client(reporter), second_room, player)

    assert response.status_code == 409
    assert response.json()["code"] == "already_reported"


def test_reports_about_two_players_in_one_room_both_count(make_user, make_room, fake_ai, api_client) -> None:
    fake_ai(AI_ALLOWED)
    first_player, second_player, reporter = make_user(), make_user(), make_user()
    room = make_room(members=(first_player, second_player, reporter))
    save_frame(first_player)
    save_frame(second_player)

    responses = [
        report_frame(api_client(reporter), room, first_player),
        report_frame(api_client(reporter), room, second_player),
    ]

    assert [response.status_code for response in responses] == [200, 200]


def test_outsiders_cannot_report_players_of_a_private_room(make_user, make_room, fake_ai, api_client) -> None:
    fake_ai(AI_ALLOWED)
    player = make_user()
    room = make_room(members=(player,))
    save_frame(player)

    response = report_frame(api_client(make_user()), room, player)

    assert response.status_code == 404
    assert response.json()["code"] == "room_not_found"


def test_players_who_are_not_in_the_room_cannot_be_reported_there(
    make_user, make_room, fake_ai, api_client
) -> None:
    fake_ai(AI_ALLOWED)
    reporter, player_elsewhere = make_user(), make_user()
    room = make_room(members=(reporter,))
    save_frame(player_elsewhere)

    response = report_frame(api_client(reporter), room, player_elsewhere)

    assert response.status_code == 404
    assert response.json()["code"] == "member_not_found"


def test_the_default_frame_cannot_be_reported(make_user, make_room, api_client) -> None:
    player, reporter = make_user(), make_user()
    room = make_room(members=(player, reporter))
    save_frame(player)

    response = report_frame(api_client(reporter), room, player)

    assert response.status_code == 400
    assert response.json()["code"] == "nothing_to_report"


def test_frame_reports_always_say_whose_frame_it_is(make_user, make_room) -> None:
    room = make_room()
    reporter = make_user()

    with pytest.raises(IntegrityError), transaction.atomic():
        Report.objects.create(
            reporter=reporter,
            room=room,
            target=Report.Target.PROFILE_FRAME,
            reason=Report.Reason.INAPPROPRIATE,
        )


# --- Admin review -----------------------------------------------------------


@pytest.fixture
def reviewer(make_user, admin_client) -> Client:
    """The test client of an Oinkcast Admin."""
    return admin_client(make_user(is_staff=True))


def review(client: Client, frame: ProfileFrame, action: str, pixels: list[Any]) -> HttpResponse:
    """Approve or reject the frame with these pixels, like the dashboard does."""
    return client.post(
        f"/api/admin/frames/{frame.pk}/{action}", {"pixels": pixels}, content_type="application/json"
    )


def test_admin_approval_shows_a_waiting_frame(make_user, reviewer) -> None:
    player = make_user(username="penny")
    frame = save_frame(player)

    pending = reviewer.get("/api/admin/frames/pending").json()["items"]
    response = review(reviewer, frame, "approve", pending[0]["pixels"])

    assert [(item["id"], item["user"]["username"]) for item in pending] == [(frame.pk, "penny")]
    assert response.status_code == 200
    assert shown_pixels(player) == FIRST_PIXELS
    log = AdminAuditLog.objects.get()
    assert (log.action, log.target_user) == (AdminAuditLog.Action.APPROVE_FRAME, player)


def test_admins_cannot_approve_a_frame_they_have_not_seen(make_user, reviewer) -> None:
    player = make_user()
    frame = save_frame(player)
    save_frame(player, OTHER_PIXELS)

    response = review(reviewer, frame, "approve", FIRST_PIXELS)

    assert response.status_code == 409
    assert response.json()["code"] == "design_changed"
    assert shown_pixels(player) is None


def test_rejecting_a_shown_frame_brings_the_default_frame_back(make_user, fake_ai, reviewer) -> None:
    fake_ai(AI_ALLOWED)
    player = make_user()
    frame = save_frame(player)

    response = review(reviewer, frame, "reject", FIRST_PIXELS)

    assert response.status_code == 200
    assert shown_pixels(player) is None
    log = AdminAuditLog.objects.get()
    assert (log.action, log.target_user) == (AdminAuditLog.Action.REJECT_FRAME, player)


def test_a_rejected_frame_saved_again_waits_for_an_admin(make_user, fake_ai, reviewer) -> None:
    fake_ai(AI_ALLOWED)
    player = make_user()
    frame = save_frame(player)
    review(reviewer, frame, "reject", FIRST_PIXELS)

    saved_again = save_frame(player)

    assert saved_again.status == ProfileFrame.Status.PENDING_REVIEW
    assert shown_pixels(player) is None


def test_swapping_a_reported_frame_out_and_back_in_does_not_help(make_user, fake_ai, reviewer) -> None:
    fake_ai(AI_ALLOWED)
    player = make_user()
    frame = save_frame(player)
    save_frame(player, OTHER_PIXELS)

    review(reviewer, frame, "reject", FIRST_PIXELS)
    saved_again = save_frame(player, FIRST_PIXELS)

    assert saved_again.status == ProfileFrame.Status.PENDING_REVIEW
    assert shown_pixels(player) == OTHER_PIXELS


def test_a_rejection_during_the_ai_check_still_counts(make_user, fake_ai, monkeypatch) -> None:
    fake_ai(AI_ALLOWED)
    admin = make_user(is_staff=True)
    player = make_user()
    frame = save_frame(player)

    def reject_while_the_ai_looks(**arguments: Any) -> ai_services.CheckResult:
        admin_services.review_frame(admin=admin, frame_id=frame.pk, seen_pixels=FIRST_PIXELS, approve=False)
        return ai_services.CheckResult(verdict=ai_services.Verdict.ALLOWED)

    monkeypatch.setattr(ai_services, "check_pixel_design", reject_while_the_ai_looks)

    saved_again = save_frame(player)

    assert saved_again.status == ProfileFrame.Status.PENDING_REVIEW
    assert shown_pixels(player) is None


def test_players_cannot_see_the_frames_that_wait(make_user, api_client) -> None:
    player = make_user()
    save_frame(player)

    response = api_client(player).get("/api/admin/frames/pending")

    assert response.status_code == 404


@pytest.mark.parametrize("action", ["approve", "reject"])
def test_players_cannot_review_frames(make_user, api_client, action: str) -> None:
    player = make_user()
    frame = save_frame(player)

    response = review(api_client(player), frame, action, FIRST_PIXELS)

    assert response.status_code == 404
    frame.refresh_from_db()
    assert frame.status == ProfileFrame.Status.PENDING_REVIEW


def test_admins_see_reported_frames_next_to_reported_coins(
    make_user, make_room, fake_ai, api_client, reviewer
) -> None:
    fake_ai(AI_ALLOWED)
    player, reporter = make_user(username="penny"), make_user()
    room = make_room(members=(player, reporter))
    frame = save_frame(player)
    report_frame(api_client(reporter), room, player)
    save_frame(player, OTHER_PIXELS)

    report = reviewer.get("/api/admin/reports").json()["items"][0]

    assert report["target"] == "profile_frame"
    assert report["reported_user"]["username"] == "penny"
    assert report["design_id"] == frame.pk
    assert report["reported_design"]["pixels"] == FIRST_PIXELS
    assert report["design_state"] == "replaced"
    assert report["current_design"]["pixels"] == OTHER_PIXELS


def test_closing_a_frame_report_says_whose_frame_it_was(
    make_user, make_room, fake_ai, api_client, reviewer
) -> None:
    fake_ai(AI_ALLOWED)
    player, reporter = make_user(), make_user()
    room = make_room(members=(player, reporter))
    save_frame(player)
    report_frame(api_client(reporter), room, player)

    reviewer.post(
        f"/api/admin/reports/{Report.objects.get().pk}/resolve",
        {"status": "reviewed"},
        content_type="application/json",
    )

    log = AdminAuditLog.objects.get(action=AdminAuditLog.Action.RESOLVE_REPORT)
    assert log.target_user == player


def test_admins_see_a_players_frame_on_their_page(make_user, fake_ai, reviewer) -> None:
    fake_ai(AI_ALLOWED)
    player = make_user()
    frame = save_frame(player)

    user_page = reviewer.get(f"/api/admin/users/{player.pk}").json()

    assert user_page["frame_id"] == frame.pk
    assert user_page["frame"]["pixels"] == FIRST_PIXELS


def test_waiting_frames_count_in_the_metrics(make_user, reviewer) -> None:
    save_frame(make_user())

    metrics = reviewer.get("/api/admin/metrics/overview").json()

    assert metrics["needs_attention"]["pending_frames"] == 1


# --- Account deletion -------------------------------------------------------


def test_deleting_an_account_deletes_the_drawing_everywhere(
    make_user, make_room, fake_ai, api_client
) -> None:
    fake_ai(AI_ALLOWED)
    player, reporter = make_user(), make_user()
    room = make_room(members=(player, reporter))
    save_frame(player)
    report_frame(api_client(reporter), room, player)

    account_services.delete_account(user=player, deleted_by=player)

    assert ProfileFrame.objects.count() == 0
    report = Report.objects.get()
    assert (report.design_size, report.design_pixels) == (None, None)


def test_a_report_about_a_deleted_account_still_opens(
    make_user, make_room, fake_ai, api_client, reviewer
) -> None:
    fake_ai(AI_ALLOWED)
    player, reporter = make_user(), make_user()
    room = make_room(members=(player, reporter))
    save_frame(player)
    report_frame(api_client(reporter), room, player)
    account_services.delete_account(user=player, deleted_by=player)

    report = reviewer.get("/api/admin/reports").json()["items"][0]

    assert report["design_id"] is None
    assert report["reported_design"] is None
    assert report["design_state"] is None


def test_an_account_deleted_during_the_ai_check_keeps_no_frame(make_user, fake_ai, monkeypatch) -> None:
    fake_ai(AI_ALLOWED)
    player = make_user()

    def delete_while_the_ai_looks(**arguments: Any) -> ai_services.CheckResult:
        account_services.delete_account(user=User.objects.get(pk=player.pk), deleted_by=player)
        return ai_services.CheckResult(verdict=ai_services.Verdict.ALLOWED)

    monkeypatch.setattr(ai_services, "check_pixel_design", delete_while_the_ai_looks)

    with pytest.raises(DesignNotFoundError):
        save_frame(player)

    assert ProfileFrame.objects.count() == 0
