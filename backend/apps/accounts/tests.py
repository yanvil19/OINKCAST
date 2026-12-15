"""
Account tests: the welcome step, usernames, account deletion, Google/Discord
email matching and allauth's email flows (BACKEND.md section 10).
"""

import re
from datetime import timedelta
from urllib.parse import unquote

import pytest
from allauth.account.adapter import get_adapter as get_account_adapter
from allauth.account.models import EmailAddress
from allauth.core import context
from allauth.socialaccount.adapter import get_adapter as get_social_adapter
from allauth.socialaccount.models import SocialAccount, SocialLogin
from django.core.exceptions import ValidationError
from django.test import RequestFactory

from apps.accounts import services as account_services
from apps.accounts.emails import email_links, send_email_within_daily_limit
from apps.accounts.errors import (
    InvalidUsernameError,
    ReservedUsernameError,
    UsernameChangeTooSoonError,
    UsernameTakenError,
)
from apps.accounts.models import EmailLog, User
from apps.common import clock
from apps.moderation.models import FlaggedContent
from apps.piggybank.models import CoinLedger
from apps.predictions.models import Pick, Prediction
from conftest import TEST_PASSWORD, balance_of, change_settings, make_pick, save_login_records

ALLAUTH = "/_allauth/browser/v1"


def post_json(client, url: str, body: dict) -> object:
    return client.post(url, body, content_type="application/json")


def put_json(client, url: str, body: dict) -> object:
    return client.put(url, body, content_type="application/json")


# --- Who can use the API ----------------------------------------------------


def test_logged_out_requests_get_401(api_client) -> None:
    response = api_client().get("/api/piggybank")

    assert response.status_code == 401
    assert response.json()["code"] == "not_logged_in"


def test_api_refuses_users_who_have_not_finished_the_welcome_step(make_user, api_client) -> None:
    new_user = make_user(finished_welcome_step=False)
    client = api_client(new_user)

    blocked_response = client.get("/api/piggybank")
    me_response = client.get("/api/me")

    assert blocked_response.status_code == 403
    assert blocked_response.json()["code"] == "onboarding_required"
    assert me_response.status_code == 200
    assert me_response.json()["onboarding"]["needs_onboarding"] is True


def test_config_endpoint_works_without_login(api_client, db) -> None:
    response = api_client().get("/api/config")

    assert response.status_code == 200
    assert response.json()["minimum_age"] == 18
    assert response.json()["login_providers"] == ["discord", "google"]


# --- Welcome step -----------------------------------------------------------


def finish_welcome_step(client, **overrides: object) -> object:
    body = {"username": "PinkPig", "age_confirmed": True, "terms_accepted": True, **overrides}
    return post_json(client, "/api/me/onboarding", body)


def test_welcome_step_gives_welcome_coins_once(make_user, api_client) -> None:
    new_user = make_user(finished_welcome_step=False, coins=0)
    client = api_client(new_user)

    first_response = finish_welcome_step(client)
    second_response = finish_welcome_step(client, username="OtherPig")

    assert first_response.status_code == 200
    assert first_response.json()["welcome_coins_given"] == 100
    assert first_response.json()["me"]["username"] == "PinkPig"
    assert second_response.status_code == 409
    assert balance_of(new_user) == 100
    assert CoinLedger.objects.filter(user=new_user, reason="welcome").count() == 1


def test_welcome_step_needs_age_and_terms(make_user, api_client) -> None:
    client = api_client(make_user(finished_welcome_step=False))

    no_age_response = finish_welcome_step(client, age_confirmed=False)
    no_terms_response = finish_welcome_step(client, terms_accepted=False)

    assert no_age_response.json()["code"] == "age_not_confirmed"
    assert no_terms_response.json()["code"] == "terms_not_accepted"


def make_google_or_discord_newcomer(make_user) -> User:
    """A Google or Discord account before the welcome step: still on its placeholder username."""
    placeholder_username = account_services.generate_placeholder_username()
    return make_user(username=placeholder_username, finished_welcome_step=False)


def test_welcome_step_asks_google_and_discord_accounts_for_a_username(make_user, api_client) -> None:
    client = api_client(make_google_or_discord_newcomer(make_user))

    me_response = client.get("/api/me")
    no_username_response = finish_welcome_step(client, username=None)

    assert me_response.json()["onboarding"]["needs_username"] is True
    assert no_username_response.json()["code"] == "invalid_username"


def test_welcome_step_saves_the_country_the_player_chose(make_user, api_client) -> None:
    new_user = make_google_or_discord_newcomer(make_user)

    response = finish_welcome_step(api_client(new_user), country="PH")

    assert response.status_code == 200
    assert response.json()["me"]["country"] == "PH"
    new_user.refresh_from_db()
    assert new_user.country == "PH"


def test_welcome_step_works_without_a_country(make_user, api_client) -> None:
    new_user = make_google_or_discord_newcomer(make_user)

    response = finish_welcome_step(api_client(new_user))

    assert response.status_code == 200
    assert response.json()["me"]["country"] == ""


def test_welcome_step_keeps_the_username_and_country_chosen_at_signup(make_user, api_client) -> None:
    new_user = make_user(username="SignupPig", finished_welcome_step=False)
    new_user.country = "PH"
    new_user.save(update_fields=["country"])
    client = api_client(new_user)

    me_response = client.get("/api/me")
    response = finish_welcome_step(client, username=None, country="")

    assert me_response.json()["onboarding"]["needs_username"] is False
    assert response.status_code == 200
    assert response.json()["me"]["username"] == "SignupPig"
    assert response.json()["me"]["country"] == "PH"
    assert response.json()["welcome_coins_given"] == 100


def test_welcome_step_refuses_a_signup_username_the_ai_flags(make_user, api_client, fake_ai) -> None:
    fake_ai({"verdict": "flagged", "reason": "insult"})
    new_user = make_user(username="RudePig", finished_welcome_step=False)

    response = finish_welcome_step(api_client(new_user), username=None)

    assert response.status_code == 400
    assert response.json()["code"] == "content_flagged"
    new_user.refresh_from_db()
    assert new_user.has_finished_welcome_step is False


def test_welcome_step_lets_go_of_a_refused_signup_username_and_asks_for_a_new_one(
    make_user, api_client, fake_ai
) -> None:
    fake_ai({"verdict": "flagged", "reason": "insult"})
    new_user = make_user(username="RudePig", finished_welcome_step=False)
    client = api_client(new_user)

    finish_welcome_step(client, username=None)
    # Asked again, like a page reload: the welcome step still asks for a new username.
    me_response = client.get("/api/me")

    assert me_response.json()["username"].startswith("piggy_")
    assert me_response.json()["onboarding"]["needs_username"] is True
    assert not User.objects.filter(username__iexact="RudePig").exists()


def test_welcome_step_keeps_the_signup_username_when_a_typed_one_is_refused(
    make_user, api_client, fake_ai
) -> None:
    fake_ai({"verdict": "flagged", "reason": "insult"})
    new_user = make_user(username="SignupPig", finished_welcome_step=False)

    response = finish_welcome_step(api_client(new_user), username="RudePig")

    assert response.json()["code"] == "content_flagged"
    new_user.refresh_from_db()
    assert new_user.username == "SignupPig"


def test_welcome_step_takes_a_new_username_and_country_after_the_signup_one_was_refused(
    make_user, api_client, fake_ai
) -> None:
    new_user = make_user(username="RudePig", finished_welcome_step=False)
    client = api_client(new_user)
    fake_ai({"verdict": "flagged", "reason": "insult"})
    finish_welcome_step(client, username=None)
    fake_ai({"verdict": "allowed", "reason": ""})

    response = finish_welcome_step(client, username="KindPig", country="PH")

    assert response.status_code == 200
    assert response.json()["me"]["username"] == "KindPig"
    assert response.json()["me"]["country"] == "PH"
    assert response.json()["welcome_coins_given"] == 100


def test_welcome_step_sends_a_signup_username_to_review_when_the_ai_is_down(make_user, api_client) -> None:
    new_user = make_user(username="SignupPig", finished_welcome_step=False)

    response = finish_welcome_step(api_client(new_user), username=None)

    assert response.status_code == 200
    flagged = FlaggedContent.objects.get()
    assert (flagged.kind, flagged.text, flagged.author) == ("username", "SignupPig", new_user)


def test_welcome_step_refuses_a_country_that_is_not_on_the_list(make_user, api_client) -> None:
    new_user = make_google_or_discord_newcomer(make_user)

    response = finish_welcome_step(api_client(new_user), country="ZZ")

    assert response.status_code == 400
    assert response.json()["code"] == "unknown_country"
    new_user.refresh_from_db()
    assert new_user.has_finished_welcome_step is False


def test_player_can_change_their_country_and_stop_sharing_it(make_user, api_client) -> None:
    player = make_user()
    client = api_client(player)

    shared_response = put_json(client, "/api/me/country", {"country": "JP"})
    unknown_response = put_json(client, "/api/me/country", {"country": "ZZ"})
    stopped_response = put_json(client, "/api/me/country", {"country": ""})

    assert shared_response.json()["country"] == "JP"
    assert unknown_response.json()["code"] == "unknown_country"
    assert stopped_response.json()["country"] == ""
    player.refresh_from_db()
    assert player.country == ""


def test_new_terms_version_asks_again_without_new_coins(make_user, api_client, settings) -> None:
    user = make_user(coins=0)
    settings.TERMS_VERSION = "2099-01-01"
    client = api_client(user)

    blocked_response = client.get("/api/piggybank")
    me_response = client.get("/api/me")
    accept_response = post_json(
        client, "/api/me/onboarding", {"age_confirmed": False, "terms_accepted": True}
    )

    assert blocked_response.json()["code"] == "onboarding_required"
    assert me_response.json()["onboarding"]["needs_terms"] is True
    assert me_response.json()["onboarding"]["needs_username"] is False
    assert accept_response.status_code == 200
    assert accept_response.json()["welcome_coins_given"] == 0
    assert client.get("/api/piggybank").status_code == 200


# --- Usernames --------------------------------------------------------------


@pytest.mark.parametrize("bad_username", ["ab", "a" * 21, "has space", "dash-name", "émile", "pig!"])
def test_usernames_must_follow_the_rules(make_user, bad_username: str) -> None:
    user = make_user()

    with pytest.raises(InvalidUsernameError):
        account_services.ensure_username_allowed(bad_username, current_user=user)


@pytest.mark.parametrize(
    "reserved_username", ["admin", "Admin", "MODERATOR", "piggy_abc123", "deleted_7", "OinkcastFan"]
)
def test_reserved_usernames_are_refused(make_user, reserved_username: str) -> None:
    user = make_user()

    with pytest.raises(ReservedUsernameError):
        account_services.ensure_username_allowed(reserved_username, current_user=user)


def test_usernames_are_unique_ignoring_case(make_user) -> None:
    make_user(username="PinkPig")
    other_user = make_user()

    with pytest.raises(UsernameTakenError):
        account_services.ensure_username_allowed("pinkpig", current_user=other_user)


def test_username_check_endpoint_gives_a_live_hint(make_user, api_client) -> None:
    make_user(username="PinkPig")
    client = api_client(make_user())

    taken_response = client.get("/api/me/username-check?username=PINKPIG")
    free_response = client.get("/api/me/username-check?username=BluePig")

    assert taken_response.json() == {
        "available": False,
        "reason": "username_taken",
        "message": taken_response.json()["message"],
    }
    assert free_response.json()["available"] is True


def test_username_can_change_once_every_30_days(make_user) -> None:
    user = make_user(username="PinkPig")

    account_services.change_username(user=user, new_username="BluePig")
    with pytest.raises(UsernameChangeTooSoonError):
        account_services.change_username(user=user, new_username="GreenPig")

    User.objects.filter(pk=user.pk).update(username_changed_at=clock.now() - timedelta(days=30, seconds=1))
    user.refresh_from_db()
    account_services.change_username(user=user, new_username="GreenPig")
    user.refresh_from_db()
    assert user.username == "GreenPig"


def test_new_accounts_get_a_random_placeholder_username(db) -> None:
    username = account_services.generate_placeholder_username()

    assert re.fullmatch(r"piggy_[a-z0-9]{6}", username)


# --- Deleting an account ----------------------------------------------------


def test_delete_account_removes_personal_data_and_keeps_coin_history(
    make_user, make_room, make_prediction, api_client
) -> None:
    leaving_user = make_user(username="LeavingPig")
    leaving_user.country = "PH"
    leaving_user.save(update_fields=["country"])
    friend = make_user()
    own_room = make_room(owner=leaving_user, members=(friend,))
    own_prediction = make_prediction(room=own_room)
    make_pick(friend, own_prediction, answer_index=0, amount=40)
    other_room = make_room(owner=friend, members=(leaving_user,), name="Friend's room")
    other_prediction = make_prediction(room=other_room)
    make_pick(leaving_user, other_prediction, answer_index=1, amount=25)
    client = api_client(leaving_user)

    response = post_json(client, "/api/me/delete", {"confirm_username": "LeavingPig"})

    assert response.status_code == 200
    leaving_user.refresh_from_db()
    assert leaving_user.username == f"deleted_{leaving_user.pk}"
    assert leaving_user.email == ""
    assert leaving_user.country == ""
    assert leaving_user.is_active is False
    assert leaving_user.has_usable_password() is False
    assert leaving_user.deleted_at is not None
    assert not EmailAddress.objects.filter(user=leaving_user).exists()

    # Their own room is deleted, and its open prediction refunded.
    own_room.refresh_from_db()
    assert own_room.deleted_at is not None
    assert balance_of(friend) == 1_000
    own_prediction.refresh_from_db()
    assert own_prediction.status == Prediction.Status.CANCELLED

    # They left the other room, but their pick and coin history stay.
    other_room.refresh_from_db()
    assert other_room.member_count == 1
    assert Pick.objects.filter(user=leaving_user, prediction=other_prediction).exists()
    assert CoinLedger.objects.filter(user=leaving_user, reason="pick").exists()

    # The session ended.
    assert client.get("/api/me").status_code == 401


def test_delete_account_needs_the_exact_username(make_user, api_client) -> None:
    user = make_user(username="StayingPig")

    response = post_json(api_client(user), "/api/me/delete", {"confirm_username": "stayingpig"})

    assert response.json()["code"] == "username_mismatch"
    user.refresh_from_db()
    assert user.deleted_at is None


def test_delete_account_needs_a_login_in_the_last_5_minutes(make_user, api_client) -> None:
    user = make_user(username="StayingPig")
    client = api_client(user)
    save_login_records(client, user, methods=["password"], seconds_ago=6 * 60)

    response = post_json(client, "/api/me/delete", {"confirm_username": "StayingPig"})

    assert response.status_code == 403
    assert response.json()["code"] == "reauthentication_required"


def test_admins_cannot_delete_their_own_account(make_user, api_client) -> None:
    admin = make_user(username="AdminPig", is_staff=True)

    response = post_json(api_client(admin), "/api/me/delete", {"confirm_username": "AdminPig"})

    assert response.json()["code"] == "admin_cannot_delete_account"


# --- Google and Discord logins with an email that has an account ------------


def social_login_with_email(email: str, *, provider_verified: bool) -> SocialLogin:
    return SocialLogin(
        user=User(email=email),
        account=SocialAccount(provider="google", uid="google-user-1"),
        email_addresses=[EmailAddress(email=email, verified=provider_verified, primary=True)],
    )


def look_up_social_login(sociallogin: SocialLogin) -> None:
    """What allauth does when a Google/Discord login comes back (lookup, then our hook)."""
    request = RequestFactory().get("/")
    with context.request_context(request):
        sociallogin.lookup()
        get_social_adapter().pre_social_login(request, sociallogin)


def test_social_login_connects_when_both_emails_are_verified(make_user) -> None:
    existing_user = make_user()
    sociallogin = social_login_with_email(existing_user.email.upper(), provider_verified=True)

    look_up_social_login(sociallogin)

    assert sociallogin.user == existing_user


def test_social_login_is_refused_when_the_existing_email_is_not_verified(make_user) -> None:
    existing_user = make_user()
    EmailAddress.objects.filter(user=existing_user).update(verified=False)
    sociallogin = social_login_with_email(existing_user.email, provider_verified=True)

    with pytest.raises(ValidationError) as error:
        look_up_social_login(sociallogin)

    assert error.value.code == "email_in_use"


def test_social_login_is_refused_when_the_provider_did_not_verify_the_email(make_user) -> None:
    existing_user = make_user()
    sociallogin = social_login_with_email(existing_user.email, provider_verified=False)

    with pytest.raises(ValidationError):
        look_up_social_login(sociallogin)


def test_social_login_with_a_new_email_starts_a_new_account(db) -> None:
    sociallogin = social_login_with_email("brand-new@example.com", provider_verified=True)

    look_up_social_login(sociallogin)

    assert sociallogin.user.pk is None


# What Google sends back at login. Oinkcast keeps none of it but the account ID.
GOOGLE_PROFILE = {
    "sub": "google-user-1",
    "name": "Real Name",
    "given_name": "Real",
    "email": "pig@example.com",
    "picture": "https://example.com/pig.png",
}


def test_new_google_account_keeps_only_the_login_id(db) -> None:
    sociallogin = social_login_with_email("brand-new@example.com", provider_verified=True)
    sociallogin.account.extra_data = dict(GOOGLE_PROFILE)
    request = RequestFactory().get("/")
    # allauth reads a few notes from the session while it saves the new account.
    request.session = {}

    with context.request_context(request):
        get_social_adapter().save_user(request, sociallogin, form=None)

    saved_account = SocialAccount.objects.get()
    assert (saved_account.uid, saved_account.extra_data) == ("google-user-1", {})


def test_returning_google_login_keeps_only_the_login_id(make_user) -> None:
    existing_user = make_user()
    SocialAccount.objects.create(user=existing_user, provider="google", uid="google-user-1")
    sociallogin = social_login_with_email(existing_user.email, provider_verified=True)
    sociallogin.account.extra_data = dict(GOOGLE_PROFILE)

    # allauth copies the new profile onto the saved account here.
    look_up_social_login(sociallogin)

    assert SocialAccount.objects.get(uid="google-user-1").extra_data == {}


# --- allauth email flows ----------------------------------------------------


def test_forgot_password_gives_the_same_answer_for_known_and_unknown_emails(
    make_user, client, mailoutbox
) -> None:
    user = make_user()

    known_response = post_json(client, f"{ALLAUTH}/auth/password/request", {"email": user.email})
    unknown_response = post_json(client, f"{ALLAUTH}/auth/password/request", {"email": "nobody@example.com"})

    assert known_response.status_code == unknown_response.status_code
    assert known_response.json() == unknown_response.json()
    # Only the real account gets an email (no "unknown account" emails).
    assert [message.to for message in mailoutbox] == [[user.email]]
    assert EmailLog.objects.get().email_type == EmailLog.EmailType.PASSWORD_RESET


def test_email_change_only_applies_after_the_new_email_is_verified(make_user, api_client, mailoutbox) -> None:
    user = make_user()
    old_email = user.email
    client = api_client(user)

    # Changing email needs "confirm it's you" first.
    refused_response = post_json(client, f"{ALLAUTH}/account/email", {"email": "new-pig@example.com"})
    reauth_response = post_json(client, f"{ALLAUTH}/auth/reauthenticate", {"password": TEST_PASSWORD})
    change_response = post_json(client, f"{ALLAUTH}/account/email", {"email": "new-pig@example.com"})

    assert refused_response.status_code == 401
    assert reauth_response.status_code == 200
    assert change_response.status_code == 200
    user.refresh_from_db()
    assert user.email == old_email

    verification_email = mailoutbox[-1]
    assert verification_email.to == ["new-pig@example.com"]
    # The key is URL-encoded in the link; the frontend decodes it (React Router does).
    verification_key = unquote(re.search(r"/verify-email/([^\s/]+)", verification_email.body).group(1))
    verify_response = post_json(client, f"{ALLAUTH}/auth/email/verify", {"key": verification_key})

    assert verify_response.status_code == 200
    user.refresh_from_db()
    assert user.email == "new-pig@example.com"
    assert list(EmailAddress.objects.filter(user=user).values_list("email", flat=True)) == [
        "new-pig@example.com"
    ]
    # The old address is told about the change.
    assert any(message.to == [old_email] for message in mailoutbox)


def test_no_emails_are_sent_once_the_daily_limit_is_reached(make_user, client, mailoutbox, settings) -> None:
    settings.BREVO_DAILY_LIMIT = 3
    user = make_user()
    EmailLog.objects.bulk_create(
        [EmailLog(email_type=EmailLog.EmailType.OTHER, status=EmailLog.Status.SENT) for _ in range(3)]
    )

    response = post_json(client, f"{ALLAUTH}/auth/password/request", {"email": user.email})

    assert response.status_code == 503
    assert response.json()["code"] == "email_limit_reached"
    assert mailoutbox == []


def test_email_guard_skips_and_logs_emails_over_the_limit(make_user, settings) -> None:
    settings.BREVO_DAILY_LIMIT = 1
    user = make_user()
    sent_emails: list[str] = []

    first_sent = send_email_within_daily_limit(
        email_type=EmailLog.EmailType.OTHER, user=user, send=lambda: sent_emails.append("first")
    )
    second_sent = send_email_within_daily_limit(
        email_type=EmailLog.EmailType.OTHER, user=user, send=lambda: sent_emails.append("second")
    )

    assert (first_sent, second_sent) == (True, False)
    assert sent_emails == ["first"]
    statuses = list(EmailLog.objects.order_by("id").values_list("status", flat=True))
    assert statuses == [EmailLog.Status.SENT, EmailLog.Status.SKIPPED_LIMIT]


def sign_up(client, **overrides: object) -> object:
    body = {
        "email": "new-pig@example.com",
        "username": "NewPig",
        "password": "pink-piggy-password-42",
        "age_confirmed": True,
        "terms_accepted": True,
        **overrides,
    }
    return post_json(client, f"{ALLAUTH}/auth/signup", body)


def test_signup_is_refused_when_registration_is_closed(client, db) -> None:
    change_settings(registration_open=False)

    response = sign_up(client)

    assert response.status_code == 403
    assert not User.objects.filter(email="new-pig@example.com").exists()


def test_signup_saves_profile_and_consent(client, db, mailoutbox) -> None:
    response = sign_up(client, country="PH")

    # Email verification is mandatory, so the account waits for the email link.
    assert response.status_code == 401
    user = User.objects.get(email="new-pig@example.com")
    assert user.username == "NewPig"
    assert user.country == "PH"
    assert user.has_finished_welcome_step is False
    status = account_services.onboarding_status(user)
    assert status["needs_username"] is False
    assert status["needs_age_confirmation"] is False
    assert status["needs_terms"] is False
    assert user.age_confirmed_at is not None
    assert user.terms_accepted_at is not None
    assert mailoutbox[0].to == ["new-pig@example.com"]


@pytest.mark.parametrize("field", ["age_confirmed", "terms_accepted"])
def test_signup_requires_both_confirmations(client, db, field) -> None:
    response = sign_up(client, **{field: False})

    assert response.status_code == 400
    assert response.json()["errors"][0]["param"] == field
    assert not User.objects.filter(email="new-pig@example.com").exists()


def test_registered_player_can_finish_welcome_without_reconfirming(client, db, fake_ai) -> None:
    assert sign_up(client).status_code == 401
    user = User.objects.get(email="new-pig@example.com")
    accepted_at = user.terms_accepted_at

    coins = account_services.complete_welcome_step(
        user=user, username=None, age_confirmed=False, terms_accepted=False
    )

    assert coins > 0
    assert user.has_finished_welcome_step
    assert user.terms_accepted_at == accepted_at


def test_signup_works_without_a_country(client, db) -> None:
    response = sign_up(client)

    assert response.status_code == 401
    assert User.objects.get(email="new-pig@example.com").country == ""


@pytest.mark.parametrize(
    ("username", "error_code"),
    [
        ("ab", "invalid_username"),
        ("has space", "invalid_username"),
        ("admin", "username_reserved"),
        ("piggy_k3m9qa", "username_reserved"),
        ("TAKENPIG", "username_taken"),
    ],
)
def test_signup_refuses_usernames_that_break_the_rules(
    client, make_user, username: str, error_code: str
) -> None:
    make_user(username="TakenPig")

    response = sign_up(client, username=username)

    assert response.status_code == 400
    assert response.json()["errors"][0]["code"] == error_code
    assert not User.objects.filter(email="new-pig@example.com").exists()


def test_signup_says_the_username_is_taken_when_someone_got_it_at_the_same_moment(
    client, make_user, monkeypatch
) -> None:
    # The other sign-up saved the name right after this form had checked that it was free.
    make_user(username="TakenPig")
    monkeypatch.setattr("apps.accounts.adapters.ensure_username_allowed", lambda username: None)

    response = sign_up(client, username="takenpig")

    assert response.status_code == 400
    assert response.json()["errors"] == [
        {"message": "That username is taken. Try another one!", "code": "username_taken", "param": "username"}
    ]
    assert not User.objects.filter(email="new-pig@example.com").exists()


def test_signup_needs_a_username(client, db) -> None:
    response = sign_up(client, username="")

    assert response.status_code == 400
    assert response.json()["errors"][0]["param"] == "username"


def test_signup_refuses_a_country_that_is_not_on_the_list(client, db) -> None:
    response = sign_up(client, country="ZZ")

    assert response.status_code == 400
    assert response.json()["errors"][0]["code"] == "unknown_country"
    assert not User.objects.filter(email="new-pig@example.com").exists()


def test_google_and_discord_accounts_start_on_a_placeholder_username(db) -> None:
    sociallogin = social_login_with_email("brand-new@example.com", provider_verified=True)
    sociallogin.user.username = "ProviderName"
    request = RequestFactory().get("/")
    # allauth reads a few notes from the session while it saves the new account.
    request.session = {}

    with context.request_context(request):
        get_social_adapter().save_user(request, sociallogin, form=None)

    assert sociallogin.user.username.startswith("piggy_")
    assert account_services.onboarding_status(sociallogin.user)["needs_username"] is True


# --- Email templates --------------------------------------------------------

EMAIL_TEMPLATES = [
    "account/email/email_confirmation_signup",
    "account/email/email_confirmation",
    "account/email/password_reset_key",
    "account/email/account_already_exists",
    "account/email/login_code",
    "account/email/password_changed",
    "account/email/password_reset",
    "account/email/password_set",
    "account/email/email_changed",
    "account/email/email_confirm",
    "account/email/email_deleted",
    "mfa/email/totp_activated",
    "mfa/email/totp_deactivated",
    "mfa/email/recovery_codes_generated",
]
GAMBLING_WORDS = ("bet", "betting", "wager", "gamble", "gambling", "jackpot", "odds", "payout", "winnings")
# STYLES.md section 13: no emojis and no em dashes in any text players see.
EMOJI_PATTERN = re.compile("[\U0001f000-\U0001faff☀-➿⬀-⯿]")
EM_DASH = "—"


def render_sample_email(template_prefix: str, rf: RequestFactory):
    """Render one allauth email with sample values for every placeholder our templates use."""
    sample_context = {
        **email_links(),
        "activate_url": "http://localhost:5173/verify-email/sample-key",
        "password_reset_url": "http://localhost:5173/reset-password/sample-key",
        "code": "PIG123",
        "email": "pig@example.com",
        "from_email": "old-pig@example.com",
        "to_email": "new-pig@example.com",
        "deleted_email": "spare-pig@example.com",
        "timestamp": clock.now(),
    }
    with context.request_context(rf.get("/")):
        return get_account_adapter().render_mail(template_prefix, "pig@example.com", sample_context)


@pytest.mark.parametrize("template_prefix", EMAIL_TEMPLATES)
def test_every_email_has_oinkcast_html_and_plain_text(template_prefix: str, rf) -> None:
    message = render_sample_email(template_prefix, rf)

    html_body = message.alternatives[0][0]
    assert message.subject.startswith("Oinkcast: ")
    assert "free game points with no real-world value" in message.body
    assert "free game points with no real-world value" in html_body
    assert "{{" not in message.body + html_body
    all_text = f"{message.subject} {message.body} {html_body}".lower()
    for word in GAMBLING_WORDS:
        assert not re.search(rf"{word}", all_text), word


@pytest.mark.parametrize("template_prefix", EMAIL_TEMPLATES)
def test_emails_have_no_emojis_or_em_dashes(template_prefix: str, rf) -> None:
    message = render_sample_email(template_prefix, rf)

    all_text = f"{message.subject} {message.body} {message.alternatives[0][0]}"
    assert not EMOJI_PATTERN.search(all_text)
    assert EM_DASH not in all_text
