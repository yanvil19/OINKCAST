from apps.common.errors import NotFoundError, OinkcastError


class AdminTwoFactorRequiredError(OinkcastError):
    status_code = 403
    code = "admin_2fa_required"
    message = "Set up two-factor login, then log in with it to use the admin dashboard."


class SuperAdminRequiredError(OinkcastError):
    status_code = 403
    code = "super_admin_required"
    message = "Only the Super Admin can do that."


class CannotActOnAdminError(OinkcastError):
    status_code = 403
    code = "cannot_act_on_admin"
    message = "Admins can't do this to themselves, other admins or the Super Admin."


class ReasonRequiredError(OinkcastError):
    code = "reason_required"
    message = "Please write a reason."


class CoinAdjustmentTooBigError(OinkcastError):
    status_code = 403
    code = "coin_adjustment_too_big"
    message = "Adjustments over 10,000 coins need the Super Admin."


class AccountDeletedError(OinkcastError):
    status_code = 409
    code = "account_deleted"
    message = "This account was already deleted."


class NotAnAdminError(OinkcastError):
    status_code = 409
    code = "not_an_admin"
    message = "This user isn't an admin."


class AlreadyAdminError(OinkcastError):
    status_code = 409
    code = "already_admin"
    message = "This user is already an admin."


class UserNotFoundError(NotFoundError):
    code = "user_not_found"
    message = "We couldn't find that user."


class AlreadyBannedError(OinkcastError):
    status_code = 409
    code = "already_banned"
    message = "This user is already banned."


class NotBannedError(OinkcastError):
    status_code = 409
    code = "not_banned"
    message = "This user isn't banned."


class EmailAlreadyVerifiedError(OinkcastError):
    status_code = 409
    code = "email_already_verified"
    message = "This user's email is already verified."


class NoEmailError(OinkcastError):
    status_code = 409
    code = "no_email"
    message = "This account has no email address."
