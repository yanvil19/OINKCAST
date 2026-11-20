from apps.common.errors import OinkcastError


class AlreadyReportedError(OinkcastError):
    status_code = 409
    code = "already_reported"
    message = "You already reported this. Thanks, an admin will take a look!"


class NothingToReportError(OinkcastError):
    code = "nothing_to_report"
    message = "This room uses the default coin, so there's nothing to report."


class AlreadyReviewedError(OinkcastError):
    status_code = 409
    code = "already_reviewed"
    message = "This was already reviewed."
