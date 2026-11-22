"""
Oinkcast's extra field on the email sign-up form (ACCOUNT_SIGNUP_FORM_CLASS): allauth adds it to
its own sign-up form, so the headless sign-up takes `country` next to the email, username and
password. The username field is allauth's own (ACCOUNT_SIGNUP_FIELDS), checked with the welcome
step's rules by OinkcastAccountAdapter.clean_username.
"""

from django import forms
from django.http import HttpRequest

from apps.accounts.errors import UnknownCountryError
from apps.accounts.models import User
from apps.accounts.services import ensure_country_allowed


class SignupCountryForm(forms.Form):
    """
    The optional country (BACKEND.md section 5): only for the landing page's world map, never
    used anywhere else. Empty means the player doesn't share one.
    """

    country = forms.CharField(required=False, max_length=2)

    def clean_country(self) -> str:
        country = self.cleaned_data["country"]
        try:
            ensure_country_allowed(country)
        except UnknownCountryError as error:
            raise forms.ValidationError(error.message, code=error.code) from error
        return country

    def signup(self, request: HttpRequest, user: User) -> None:
        """allauth calls this right after it made the account: save the country the player chose."""
        user.country = self.cleaned_data["country"]
        user.save(update_fields=["country"])
