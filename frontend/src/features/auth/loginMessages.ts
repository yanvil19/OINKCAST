import { SIGNUP_CLOSED_MESSAGE } from "../../api/auth";
import { ApiError, UNEXPECTED_ERROR_MESSAGE } from "../../api/client";

// Our own wording for allauth's login errors (also for "confirm it's you", a login again).
// Errors not listed here use the server's message.
const LOGIN_ERROR_MESSAGES: Record<string, string> = {
  email_password_mismatch: "That email and password don't match. Try again.",
  incorrect_password: "That password isn't right. Try again.",
  // A code from the authenticator app (it changes every 30 seconds), or a used recovery code.
  incorrect_code: "That code didn't work. Codes change every 30 seconds, so type the newest one.",
};

// Google and Discord logins come back to /login?error=<code> when they don't work.
const PROVIDER_LOGIN_ERROR_MESSAGES: Record<string, string> = {
  // Set in the backend's social account adapter (FRONTEND.md section 5).
  email_in_use: "This email already has an Oinkcast account. Log in with your email and password.",
  // Registration is closed in the system settings.
  signup_closed: SIGNUP_CLOSED_MESSAGE,
};
const PROVIDER_LOGIN_FAILED_MESSAGE = "That login didn't work. Try again, or log in with your email.";

/** What to tell the player when a login step (password, 2FA code, "confirm it's you") fails. */
export function describeLoginError(error: Error): string {
  if (!(error instanceof ApiError)) {
    return UNEXPECTED_ERROR_MESSAGE;
  }
  return LOGIN_ERROR_MESSAGES[error.code] ?? error.message;
}

/** What to tell the player when a Google or Discord login comes back with an error code. */
export function describeProviderLoginError(errorCode: string): string {
  return PROVIDER_LOGIN_ERROR_MESSAGES[errorCode] ?? PROVIDER_LOGIN_FAILED_MESSAGE;
}
