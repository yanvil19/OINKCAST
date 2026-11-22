from apps.common.errors import OinkcastError


class InvalidUsernameError(OinkcastError):
    code = "invalid_username"
    message = "Usernames are 3–20 letters, numbers or _."


class ReservedUsernameError(OinkcastError):
    code = "username_reserved"
    message = "That username is reserved. Try another one!"


class UsernameTakenError(OinkcastError):
    code = "username_taken"
    message = "That username is taken. Try another one!"


class SameUsernameError(OinkcastError):
    code = "same_username"
    message = "That's already your username."


class UsernameChangeTooSoonError(OinkcastError):
    code = "username_change_too_soon"
    message = "You can change your username once every 30 days."


class UnknownCountryError(OinkcastError):
    code = "unknown_country"
    message = "Choose a country from the list, or leave it empty."


class WelcomeStepAlreadyDoneError(OinkcastError):
    status_code = 409
    code = "welcome_step_done"
    message = "You already finished the welcome step."


class AgeNotConfirmedError(OinkcastError):
    code = "age_not_confirmed"
    message = "Please confirm you're old enough to use Oinkcast."


class TermsNotAcceptedError(OinkcastError):
    code = "terms_not_accepted"
    message = "Please accept the Terms of Service and Community Rules."


class ReauthenticationRequiredError(OinkcastError):
    status_code = 403
    code = "reauthentication_required"
    message = "For safety, please log in again first."


class UsernameConfirmationMismatchError(OinkcastError):
    code = "username_mismatch"
    message = "Type your username exactly to confirm."


class AdminCannotDeleteAccountError(OinkcastError):
    status_code = 403
    code = "admin_cannot_delete_account"
    message = "Admins can't delete their own account. Ask the Super Admin to remove your admin role first."
