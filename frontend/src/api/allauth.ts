/**
 * What every django-allauth headless call shares: where its API lives, its status codes, and how
 * to read its answers. allauth's endpoints live under /_allauth/, not /api/ (BACKEND.md section 4).
 */
import { ApiError, errorFromResponse, isRecord, type ApiResponse } from "./client";

export const ALLAUTH_BROWSER_API = "/_allauth/browser/v1";

export const HTTP_OK = 200;
// allauth answers 401 for "not logged in (yet)", listing the login step that's still missing.
// To someone who is logged in, it means "confirm it's you first".
export const HTTP_NOT_LOGGED_IN = 401;
// allauth answers 403 to a sign-up while registration is closed in the system settings.
export const HTTP_FORBIDDEN = 403;
// allauth answers 404 to "show my authenticator app" when 2FA isn't set up yet.
export const HTTP_NOT_FOUND = 404;
// allauth answers 409 when this browser is already logged in.
export const HTTP_ALREADY_LOGGED_IN = 409;

// allauth only allows changes to the login (2FA, password, email) within 5 minutes of
// confirming it's you (ACCOUNT_REAUTHENTICATION_TIMEOUT). Logging in doesn't count.
export const REAUTHENTICATION_REQUIRED_CODE = "reauthentication_required";
const REAUTHENTICATION_REQUIRED_MESSAGE = "Confirm it's you first.";

/**
 * Turn a failed allauth answer into an `ApiError`. A 401 to someone who is logged in becomes
 * `reauthentication_required`: the page asks them to confirm it's you, then tries again.
 */
export function allauthError(response: ApiResponse): ApiError {
  if (response.status === HTTP_NOT_LOGGED_IN && isLoggedIn(response.body)) {
    return new ApiError(REAUTHENTICATION_REQUIRED_CODE, REAUTHENTICATION_REQUIRED_MESSAGE, response.status);
  }
  return errorFromResponse(response);
}

/** True when allauth refused because the player has to confirm it's you first. */
export function isReauthenticationRequired(error: Error): boolean {
  return error instanceof ApiError && error.code === REAUTHENTICATION_REQUIRED_CODE;
}

/** The id of the login step allauth is waiting for (e.g. "verify_email"), or null. */
export function findPendingLoginStep(body: unknown): string | null {
  if (!isRecord(body) || !isRecord(body.data) || !Array.isArray(body.data.flows)) {
    return null;
  }

  for (const flow of body.data.flows) {
    if (isRecord(flow) && flow.is_pending === true && typeof flow.id === "string") {
      return flow.id;
    }
  }
  return null;
}

/** "123 456" as "123456": people often copy codes with spaces, and allauth wants them without. */
export function removeSpaces(code: string): string {
  return code.replace(/\s/g, "");
}

/** allauth's answers say in `meta.is_authenticated` whether this browser is logged in. */
function isLoggedIn(body: unknown): boolean {
  return isRecord(body) && isRecord(body.meta) && body.meta.is_authenticated === true;
}
