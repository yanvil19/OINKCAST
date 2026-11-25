"""
Account business rules: usernames, the welcome step and account deletion.
See BACKEND.md section 5, "Accounts".
"""

import re
import secrets
import string
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any

from allauth.account.models import EmailAddress
from allauth.mfa.models import Authenticator
from allauth.socialaccount.models import SocialAccount
from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import Count

from apps.accounts.countries import COUNTRY_CODES
from apps.accounts.errors import (
    AdminCannotDeleteAccountError,
    AgeNotConfirmedError,
    InvalidUsernameError,
    ReauthenticationRequiredError,
    ReservedUsernameError,
    SameUsernameError,
    TermsNotAcceptedError,
    UnknownCountryError,
    UsernameChangeTooSoonError,
    UsernameConfirmationMismatchError,
    UsernameTakenError,
    WelcomeStepAlreadyDoneError,
)
from apps.accounts.models import User
from apps.common import clock
from apps.common.errors import ContentFlaggedError
from apps.frames import services as frame_services
from apps.moderation import services as moderation_services
from apps.moderation.models import FlaggedContent
from apps.piggybank import services as piggybank_services
from apps.realtime import broadcast
from apps.rooms import services as room_services
from apps.rooms.models import RoomMembership
from apps.sitesettings.services import get_system_settings

USERNAME_PATTERN = re.compile(r"^[A-Za-z0-9_]{3,20}$")

# Compared ignoring upper and lower case.
RESERVED_USERNAMES = frozenset(
    {
        "admin",
        "administrator",
        "anonymous",
        "deleted",
        "help",
        "mod",
        "moderator",
        "null",
        "official",
        "oinkcast",
        "owner",
        "piggy",
        "root",
        "staff",
        "support",
        "system",
        "team",
        "undefined",
    }
)
# Placeholder and deleted-account names can't be picked by people.
RESERVED_USERNAME_PREFIXES = ("piggy_", "deleted_", "oinkcast")

PLACEHOLDER_PREFIX = "piggy_"
PLACEHOLDER_RANDOM_LENGTH = 6
PLACEHOLDER_ALPHABET = string.ascii_lowercase + string.digits

USERNAME_CHANGE_COOLDOWN = timedelta(days=30)


# --- Usernames --------------------------------------------------------------


def generate_placeholder_username() -> str:
    """A random username like `piggy_k3m9qa` for new accounts (never built from the email)."""
    while True:
        random_part = "".join(secrets.choice(PLACEHOLDER_ALPHABET) for _ in range(PLACEHOLDER_RANDOM_LENGTH))
        username = f"{PLACEHOLDER_PREFIX}{random_part}"
        if not User.objects.filter(username__iexact=username).exists():
            return username


def has_placeholder_username(user: User) -> bool:
    """
    Still on a random `piggy_...` name: a Google or Discord account that hasn't picked one in the
    welcome step yet, or an email sign-up whose username Piggy refused there. People can't pick
    names with this prefix themselves.
    """
    return user.username.lower().startswith(PLACEHOLDER_PREFIX)


def is_reserved_username(username: str) -> bool:
    lowercase_username = username.lower()
    if lowercase_username in RESERVED_USERNAMES:
        return True
    return lowercase_username.startswith(RESERVED_USERNAME_PREFIXES)


def is_username_taken(username: str, *, current_user: User | None = None) -> bool:
    """Taken by someone else, ignoring upper and lower case."""
    matching_users = User.objects.filter(username__iexact=username)
    if current_user is not None:
        matching_users = matching_users.exclude(pk=current_user.pk)
    return matching_users.exists()


def ensure_username_allowed(username: str, *, current_user: User | None = None) -> None:
    """Check the username rules (not the AI check). Raises a clear error if not allowed."""
    if not USERNAME_PATTERN.match(username):
        raise InvalidUsernameError()
    if is_reserved_username(username):
        raise ReservedUsernameError()
    if is_username_taken(username, current_user=current_user):
        raise UsernameTakenError()


def check_username(username: str, *, current_user: User) -> dict[str, Any]:
    """For the live "is it free?" hint in the welcome step and settings."""
    try:
        ensure_username_allowed(username, current_user=current_user)
    except (InvalidUsernameError, ReservedUsernameError, UsernameTakenError) as error:
        return {"available": False, "reason": error.code, "message": error.message}
    return {"available": True, "reason": None, "message": "That name is free!"}


def username_change_available_at(user: User) -> datetime | None:
    """When the user may change their username next, or None if they may now."""
    if user.username_changed_at is None:
        return None
    next_change_at = user.username_changed_at + USERNAME_CHANGE_COOLDOWN
    if clock.now() >= next_change_at:
        return None
    return next_change_at


def change_username(*, user: User, new_username: str) -> User:
    """Change the username, at most once every 30 days. Checked by AI moderation."""
    next_change_at = username_change_available_at(user)
    if next_change_at is not None:
        raise UsernameChangeTooSoonError(details={"next_change_at": next_change_at.isoformat()})
    if new_username == user.username:
        raise SameUsernameError()
    ensure_username_allowed(new_username, current_user=user)

    # AI is called before the transaction, never while holding row locks.
    moderation = moderation_services.check_public_text(author=user, texts=[new_username])

    with transaction.atomic():
        locked_user = User.objects.select_for_update().get(pk=user.pk)
        if username_change_available_at(locked_user) is not None:
            raise UsernameChangeTooSoonError()

        locked_user.username = new_username
        locked_user.username_changed_at = clock.now()
        save_username_or_raise_taken(locked_user, ["username", "username_changed_at"])

        if moderation.needs_review:
            moderation_services.add_flagged_content(
                kind=FlaggedContent.Kind.USERNAME, author=locked_user, text=new_username
            )
    return locked_user


# last_active_at is saved at most this often, so an active player costs one write a minute.
LAST_ACTIVE_UPDATE_INTERVAL = timedelta(minutes=1)
# Online means seen this recently. Open pages say "I'm here" every 45 seconds
# (PresenceHeartbeat), so a player stays online while a page is open and showing.
ONLINE_WINDOW = timedelta(minutes=2)


@dataclass
class OnlinePlayers:
    """Everyone online now, and how many of them shared each country (only countries with someone)."""

    total: int
    by_country: dict[str, int]


def update_last_active_at(user: User) -> None:
    """Save that the user is active now, at most once a minute (LastActiveMiddleware, POST /me/presence)."""
    current_time = clock.now()
    last_active_at = user.last_active_at
    if last_active_at is not None and current_time - last_active_at < LAST_ACTIVE_UPDATE_INTERVAL:
        return
    User.objects.filter(pk=user.pk).update(last_active_at=current_time)
    user.last_active_at = current_time


def count_online_players() -> OnlinePlayers:
    """
    Players with Oinkcast open right now, for the landing page (BACKEND.md section 4, "Landing").
    Only counts per country leave this function, never who the players are.
    """
    online_since = clock.now() - ONLINE_WINDOW
    online_accounts = User.objects.filter(
        last_active_at__gte=online_since, is_active=True, deleted_at__isnull=True
    )

    by_country: dict[str, int] = {}
    country_counts = (
        online_accounts.exclude(country="")
        .values("country")
        .annotate(player_count=Count("id"))
        .order_by("country")
    )
    for row in country_counts:
        by_country[row["country"]] = row["player_count"]
    return OnlinePlayers(total=online_accounts.count(), by_country=by_country)


def ensure_country_allowed(country: str) -> None:
    """A country from the list (countries.py), or "" for not sharing one."""
    if country != "" and country not in COUNTRY_CODES:
        raise UnknownCountryError()


def change_country(*, user: User, country: str) -> User:
    """Share my country for the landing page's world map, or stop sharing it with ""."""
    ensure_country_allowed(country)
    user.country = country
    user.save(update_fields=["country"])
    return user


def save_username_or_raise_taken(user: User, update_fields: list[str]) -> None:
    """Save, turning the database's case-insensitive unique check into a friendly error."""
    try:
        with transaction.atomic():
            user.save(update_fields=update_fields)
    except IntegrityError as error:
        raise UsernameTakenError() from error


# --- Welcome step -----------------------------------------------------------


def choose_welcome_step_username(*, user: User, typed_username: str | None) -> str:
    """
    The username the welcome step saves. Email sign-ups picked theirs on the sign-up form, so
    they send none. Accounts on a placeholder must type one: Google and Discord accounts, and
    email sign-ups whose sign-up username Piggy refused.
    """
    if typed_username:
        ensure_username_allowed(typed_username, current_user=user)
        return typed_username
    if has_placeholder_username(user):
        raise InvalidUsernameError()
    return user.username


def release_refused_signup_username(user: User) -> None:
    """
    Piggy refused the username picked on the sign-up form. Put the account back on a random
    placeholder: the refused name isn't held any more, and /me says `needs_username`, so the
    welcome step asks for a new one, also after a page reload.
    """
    refused_username = user.username
    # Only while the account still holds the refused name and hasn't finished the welcome step,
    # in case another request changed it in the meantime.
    User.objects.filter(pk=user.pk, username=refused_username, age_confirmed_at__isnull=True).update(
        username=generate_placeholder_username()
    )
    user.refresh_from_db(fields=["username"])


def complete_welcome_step(
    *,
    user: User,
    username: str | None,
    age_confirmed: bool,
    terms_accepted: bool,
    country: str = "",
) -> int:
    """
    Save the welcome step: age confirmation and Terms acceptance, plus the username and the
    optional country ("" when the player doesn't share one) for accounts that haven't picked
    them yet. Email sign-ups picked both on the sign-up form, so the username they chose is
    checked by the AI here, before anyone can see it, and their country stays as it is. If Piggy
    refuses that username, the account goes back to a placeholder, and the next try sends a new
    username and the country, like a Google or Discord account.

    The first time, it also gives the welcome coins (once only). When only the
    Terms version changed, it just records the new acceptance: no new age check,
    no new coins. Returns the number of welcome coins given (0 when none).
    """
    if user.has_finished_welcome_step:
        raise WelcomeStepAlreadyDoneError()
    if not terms_accepted:
        raise TermsNotAcceptedError()

    is_first_time = user.age_confirmed_at is None
    is_choosing_country = is_first_time and has_placeholder_username(user)
    username_to_save = ""
    moderation = None
    if is_first_time:
        if not age_confirmed:
            raise AgeNotConfirmedError()
        username_to_save = choose_welcome_step_username(user=user, typed_username=username)
        if is_choosing_country:
            ensure_country_allowed(country)
        is_checking_signup_username = username_to_save == user.username
        try:
            moderation = moderation_services.check_public_text(author=user, texts=[username_to_save])
        except ContentFlaggedError:
            if is_checking_signup_username:
                release_refused_signup_username(user)
            raise

    welcome_coins_given = 0
    with transaction.atomic():
        # Lock the user's row so the welcome coins can only ever be given once.
        locked_user = User.objects.select_for_update().get(pk=user.pk)
        if locked_user.has_finished_welcome_step:
            raise WelcomeStepAlreadyDoneError()

        current_time = clock.now()
        update_fields = ["terms_accepted_at", "terms_version"]
        if locked_user.age_confirmed_at is None:
            if moderation is None:
                # The account changed between the checks above and the lock.
                raise WelcomeStepAlreadyDoneError()
            locked_user.username = username_to_save
            locked_user.age_confirmed_at = current_time
            update_fields += ["username", "age_confirmed_at"]
            if is_choosing_country:
                locked_user.country = country
                update_fields.append("country")
            welcome_coins_given = piggybank_services.give_welcome_coins(locked_user)

        locked_user.terms_accepted_at = current_time
        locked_user.terms_version = settings.TERMS_VERSION
        save_username_or_raise_taken(locked_user, update_fields)

        if moderation is not None and moderation.needs_review:
            moderation_services.add_flagged_content(
                kind=FlaggedContent.Kind.USERNAME, author=locked_user, text=username_to_save
            )

    user.refresh_from_db()
    return welcome_coins_given


def onboarding_status(user: User) -> dict[str, Any]:
    """
    What the welcome step still needs from this user. The username (and the optional country)
    only from accounts on a placeholder: Google and Discord accounts, and email sign-ups whose
    sign-up username Piggy refused.
    """
    needs_age_confirmation = user.age_confirmed_at is None
    needs_username = needs_age_confirmation and has_placeholder_username(user)
    needs_terms = user.terms_version != settings.TERMS_VERSION
    return {
        "needs_onboarding": not user.has_finished_welcome_step,
        "needs_username": needs_username,
        "needs_age_confirmation": needs_age_confirmation,
        "needs_terms": needs_terms,
        "minimum_age": get_system_settings().minimum_age,
        "terms_version": settings.TERMS_VERSION,
    }


# --- Account deletion -------------------------------------------------------


def delete_account(
    *,
    user: User,
    deleted_by: User,
    write_audit_log: Callable[[User], None] | None = None,
) -> None:
    """
    Delete an account by removing personal data, keeping the row so coin history
    and the audit log still add up (BACKEND.md section 5, "Accounts").

    `deleted_by` is the user themself or the admin who deleted the account.
    Callers check who is allowed to delete whom. Admin deletions pass
    `write_audit_log`, which runs inside the transaction that removes the data.
    """
    # 1. Rooms they own are deleted, and their open predictions refunded.
    #    Each room is closed in its own transaction (rooms/services.py).
    owned_room_ids = list(
        RoomMembership.objects.filter(
            user=user, role=RoomMembership.Role.OWNER, room__deleted_at__isnull=True
        ).values_list("room_id", flat=True)
    )
    for room_id in owned_room_ids:
        room_services.close_room(room_id=room_id, closed_by=deleted_by)

    # 2. Leave every other room and remove personal data, in one transaction.
    with transaction.atomic():
        locked_user = User.objects.select_for_update().get(pk=user.pk)
        if locked_user.is_deleted:
            return

        room_services.remove_all_memberships(user=locked_user)

        locked_user.username = f"deleted_{locked_user.pk}"
        locked_user.email = ""
        locked_user.first_name = ""
        locked_user.last_name = ""
        locked_user.avatar_url = None
        locked_user.country = ""
        locked_user.set_unusable_password()
        locked_user.is_active = False
        locked_user.is_staff = False
        locked_user.deleted_at = clock.now()
        locked_user.save()

        EmailAddress.objects.filter(user=locked_user).delete()
        SocialAccount.objects.filter(user=locked_user).delete()
        Authenticator.objects.filter(user=locked_user).delete()
        frame_services.delete_frame(locked_user)
        moderation_services.forget_reported_frames(locked_user)

        # Old usernames waiting for review would still show the person's name.
        FlaggedContent.objects.filter(author=locked_user, kind=FlaggedContent.Kind.USERNAME).update(
            text="(deleted account)"
        )

        if write_audit_log is not None:
            write_audit_log(locked_user)

        # Sessions end because the account is inactive and its password changed.
        # Open WebSockets are closed right after the transaction commits.
        broadcast.disconnect_user_after_commit(locked_user.pk)


def delete_own_account(*, user: User, confirm_username: str, has_recent_login: bool) -> None:
    """
    `POST /me/delete`: the user deletes their own account (SECURITY.md section 16).
    Needs the exact username typed and a login or re-login in the last 5 minutes.
    """
    if user.is_oinkcast_admin:
        raise AdminCannotDeleteAccountError()
    if confirm_username != user.username:
        raise UsernameConfirmationMismatchError()
    if not has_recent_login:
        raise ReauthenticationRequiredError()
    delete_account(user=user, deleted_by=user)
