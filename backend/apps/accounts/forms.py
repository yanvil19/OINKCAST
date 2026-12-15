"""Extra fields for email registration."""

from django import forms
from django.http import HttpRequest

from apps.accounts.errors import UnknownCountryError
from apps.accounts.models import User
from apps.accounts.services import ensure_country_allowed
from apps.sitesettings.services import get_system_settings


class RegistrationForm(forms.Form):
    country = forms.CharField(required=False, max_length=2)
    age_confirmed = forms.BooleanField()
    terms_accepted = forms.BooleanField(
        error_messages={"required": "Please accept the Terms of Service and Community Rules."}
    )

    def __init__(self, *args, **kwargs) -> None:
        super().__init__(*args, **kwargs)
        minimum_age = get_system_settings().minimum_age
        self.fields["age_confirmed"].error_messages["required"] = (
            f"Please confirm that you are at least {minimum_age} years old."
        )

    def clean_country(self) -> str:
        country = self.cleaned_data["country"]
        try:
            ensure_country_allowed(country)
        except UnknownCountryError as error:
            raise forms.ValidationError(error.message, code=error.code) from error
        return country

    def signup(self, request: HttpRequest, user: User) -> None:
        """The account adapter saves the registration fields with the new user."""
