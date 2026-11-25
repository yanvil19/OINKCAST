"""Request and response shapes for the current user's account."""

from datetime import datetime

from ninja import Field, Schema

from apps.cosmetics.schemas import DesignView, OwnDesignView

# The username rules (3–20 letters, numbers or _) are checked in services.py, so
# the user gets a friendly message. These lengths only stop silly input.
USERNAME_INPUT_MAX_LENGTH = 40
CONFIRM_USERNAME_MAX_LENGTH = 150
# An ISO country code like "PH", or "" for not shared. services.py checks it's on the list.
COUNTRY_CODE_MAX_LENGTH = 2


class OnboardingStatusView(Schema):
    needs_onboarding: bool
    needs_username: bool
    needs_age_confirmation: bool
    needs_terms: bool
    minimum_age: int
    terms_version: str


class MeResponse(Schema):
    id: int
    username: str
    email: str
    avatar_url: str | None
    # "" when the player doesn't share a country.
    country: str
    # What other players see, or null for the default frame.
    frame: DesignView | None
    # My newest design, which may still wait for an admin.
    my_frame_design: OwnDesignView | None
    onboarding: OnboardingStatusView
    balance: int
    gift_ready: bool
    next_gift_at: datetime | None
    daily_gift_coins: int
    is_admin: bool
    is_super_admin: bool
    has_two_factor: bool
    admin_session_ready: bool
    has_password: bool
    login_providers: list[str]
    username_change_available_at: datetime | None
    ai_helper_uses_left: int
    max_coins_per_pick: int
    is_new_account: bool
    joined_at: datetime
    server_time: datetime


class OnboardingRequest(Schema):
    """The welcome step. Username, age and the optional country are only used the first time."""

    username: str | None = Field(None, max_length=USERNAME_INPUT_MAX_LENGTH)
    age_confirmed: bool = False
    terms_accepted: bool = False
    country: str = Field("", max_length=COUNTRY_CODE_MAX_LENGTH)


class OnboardingResponse(Schema):
    welcome_coins_given: int
    me: MeResponse


class UsernameCheckResponse(Schema):
    available: bool
    reason: str | None
    message: str


class ChangeUsernameRequest(Schema):
    username: str = Field(..., min_length=1, max_length=USERNAME_INPUT_MAX_LENGTH)


class ChangeCountryRequest(Schema):
    """A country code from the list, or "" to stop sharing it."""

    country: str = Field(..., max_length=COUNTRY_CODE_MAX_LENGTH)


class DeleteAccountRequest(Schema):
    confirm_username: str = Field(..., min_length=1, max_length=CONFIRM_USERNAME_MAX_LENGTH)
