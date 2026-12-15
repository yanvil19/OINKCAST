/**
 * Signing up, verifying the email, resetting a forgotten password, and logging in (with the 2FA
 * step) and out through django-allauth's headless API (FRONTEND.md sections 5 and 6).
 */
import {
  ALLAUTH_BROWSER_API,
  findPendingLoginStep,
  HTTP_ALREADY_LOGGED_IN,
  HTTP_FORBIDDEN,
  HTTP_NOT_LOGGED_IN,
  HTTP_OK,
  removeSpaces,
} from "./allauth";
import {
  API_URL,
  ApiError,
  CSRF_COOKIE_NAME,
  errorFromResponse,
  isRecord,
  readCookie,
  sendApiRequest,
  UNEXPECTED_ERROR_MESSAGE,
} from "./client";

const LOGIN_PAGE_PATH = "/login";
// allauth reads the key from a reset link from this header when checking it.
const PASSWORD_RESET_KEY_HEADER = "X-Password-Reset-Key";

// The 2FA step waits about 15 minutes after the password (allauth's LOGIN_TIMEOUT).
export const LOGIN_TIMED_OUT_CODE = "login_timed_out";
const LOGIN_TIMED_OUT_MESSAGE = "This login timed out. Log in with your email and password again.";

// Doesn't say "banned": the same answer could come from any switched-off account.
const ACCOUNT_INACTIVE_MESSAGE =
  "This account can't log in right now. If you think that's a mistake, contact support.";

// allauth's error code for a wrong email or password.
const WRONG_EMAIL_OR_PASSWORD_CODE = "email_password_mismatch";

export const SIGNUP_CLOSED_MESSAGE = "Oinkcast isn't taking new players right now. Check back soon.";

/** What happens after the email and password are accepted. */
export type LoginResult = "logged_in" | "needs_email_verification" | "needs_two_factor";

/** Log in with email and password. Wrong details and other problems throw an `ApiError`. */
export async function logInWithPassword(email: string, password: string): Promise<LoginResult> {
  const response = await sendApiRequest(`${ALLAUTH_BROWSER_API}/auth/login`, {
    method: "POST",
    body: { email, password },
  });

  if (response.status === HTTP_OK || response.status === HTTP_ALREADY_LOGGED_IN) {
    return "logged_in";
  }

  if (response.status === HTTP_NOT_LOGGED_IN) {
    const pendingStep = findPendingLoginStep(response.body);
    // allauth already emailed a new verification link.
    if (pendingStep === "verify_email") {
      return "needs_email_verification";
    }
    if (pendingStep === "mfa_authenticate") {
      return "needs_two_factor";
    }
    // The password was right, but the account is switched off: banned accounts have
    // is_active off (SECURITY.md section 2). allauth sends no error code for this.
    throw new ApiError("account_inactive", ACCOUNT_INACTIVE_MESSAGE, response.status);
  }

  throw errorFromResponse(response);
}

/** What happens after a sign-up is accepted. */
export type SignupResult = "logged_in" | "needs_email_verification";

/** What the email sign-up form sends (BACKEND.md section 5, "Accounts"). */
export type NewAccount = {
  email: string;
  username: string;
  password: string;
  /** An ISO code like "PH", or "" when the player doesn't share a country. */
  country: string;
  age_confirmed: boolean;
  terms_accepted: boolean;
};

/**
 * Make an account with email, username and password, and the optional country. Problems (a
 * weak password, a bad email, a taken username, sign-up closed) throw an `ApiError`.
 *
 * An email that already has an account gets the same "check your inbox" answer as a new one,
 * so nobody can find out which emails have accounts (`ACCOUNT_PREVENT_ENUMERATION`). allauth
 * emails the owner instead.
 */
export async function signUp(newAccount: NewAccount): Promise<SignupResult> {
  const response = await sendApiRequest(`${ALLAUTH_BROWSER_API}/auth/signup`, {
    method: "POST",
    body: newAccount,
  });

  if (response.status === HTTP_OK || response.status === HTTP_ALREADY_LOGGED_IN) {
    return "logged_in";
  }
  if (response.status === HTTP_NOT_LOGGED_IN && findPendingLoginStep(response.body) === "verify_email") {
    return "needs_email_verification";
  }
  if (response.status === HTTP_FORBIDDEN) {
    throw new ApiError("signup_closed", SIGNUP_CLOSED_MESSAGE, response.status);
  }
  throw errorFromResponse(response);
}

/**
 * Send a new verification link after signing up, for "Resend email".
 *
 * allauth can only resend codes, not links (`/auth/email/verify/resend` answers 409 for links).
 * But logging in with an email that isn't verified yet makes it send a new link, so this logs
 * in with the details the player just signed up with. allauth sends at most one link every
 * 3 minutes. If the email was verified in the meantime, this simply logs the player in.
 */
export async function resendVerificationEmail(email: string, password: string): Promise<LoginResult> {
  try {
    return await logInWithPassword(email, password);
  } catch (error) {
    // The email already had an account with another password, so signing up didn't make one
    // (allauth emailed the owner instead). Answer like a resend: sign-up never says which
    // emails have accounts (ACCOUNT_PREVENT_ENUMERATION).
    if (error instanceof ApiError && error.code === WRONG_EMAIL_OR_PASSWORD_CODE) {
      return "needs_email_verification";
    }
    throw error;
  }
}

/**
 * The login step allauth is waiting for in this browser (e.g. "mfa_authenticate" after the
 * password of an account with 2FA), or null when there's none: logged in, or not logging in.
 */
export async function fetchPendingLoginStep(): Promise<string | null> {
  const response = await sendApiRequest(`${ALLAUTH_BROWSER_API}/auth/session`);

  if (response.status === HTTP_OK) {
    return null;
  }
  if (response.status === HTTP_NOT_LOGGED_IN) {
    return findPendingLoginStep(response.body);
  }
  throw errorFromResponse(response);
}

/**
 * The 2FA step of a login: a code from the authenticator app, or one of the recovery codes
 * (allauth accepts both in the same field). A wrong code throws an `ApiError` (`incorrect_code`).
 * When the step timed out or never started, it throws `login_timed_out`.
 */
export async function logInWithTwoFactorCode(code: string): Promise<void> {
  const response = await sendApiRequest(`${ALLAUTH_BROWSER_API}/auth/2fa/authenticate`, {
    method: "POST",
    body: { code: removeSpaces(code) },
  });

  if (response.status === HTTP_OK) {
    return;
  }
  if (response.status === HTTP_NOT_LOGGED_IN && findPendingLoginStep(response.body) === null) {
    throw new ApiError(LOGIN_TIMED_OUT_CODE, LOGIN_TIMED_OUT_MESSAGE, response.status);
  }
  throw errorFromResponse(response);
}

/** After the email is confirmed: logged in (e.g. confirming a new email while logged in), or log in next. */
export type VerifyEmailResult = "verified_and_logged_in" | "verified";

/**
 * Confirm an email address with the key from the link in the email. An expired, used or made-up
 * key throws an `ApiError` with the code `invalid_or_expired_key`.
 *
 * Confirming never logs anyone in (`ACCOUNT_LOGIN_ON_EMAIL_CONFIRMATION` is off), so a new
 * player logs in next.
 */
export async function verifyEmail(key: string): Promise<VerifyEmailResult> {
  const response = await sendApiRequest(`${ALLAUTH_BROWSER_API}/auth/email/verify`, {
    method: "POST",
    body: { key },
  });

  if (response.status === HTTP_OK) {
    return "verified_and_logged_in";
  }
  if (response.status === HTTP_NOT_LOGGED_IN) {
    return "verified";
  }
  throw errorFromResponse(response);
}

/**
 * Email a link to pick a new password ("Forgot your password?"). The answer is the same whether
 * or not the email has an account (`ACCOUNT_PREVENT_ENUMERATION`): allauth only emails accounts
 * that exist. A badly typed email or a full daily email limit (`email_limit_reached`) throws an
 * `ApiError`.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  const response = await sendApiRequest(`${ALLAUTH_BROWSER_API}/auth/password/request`, {
    method: "POST",
    body: { email },
  });

  if (response.status === HTTP_OK) {
    return;
  }
  throw errorFromResponse(response);
}

/**
 * Check the key from a reset link before the player picks a new password, and return the email
 * of the account it's for. An expired (after 1 hour), used or made-up key throws an `ApiError`
 * with the code `invalid_password_reset`.
 */
export async function checkPasswordResetKey(key: string): Promise<string> {
  const response = await sendApiRequest(`${ALLAUTH_BROWSER_API}/auth/password/reset`, {
    headers: { [PASSWORD_RESET_KEY_HEADER]: key },
  });

  if (response.status !== HTTP_OK) {
    throw errorFromResponse(response);
  }
  return readAccountEmail(response.body);
}

/**
 * Set a new password with the key from the reset link. It doesn't log anyone in
 * (`ACCOUNT_LOGIN_ON_PASSWORD_RESET` is off), so the player logs in next with the new password.
 * A weak password or a dead key (`invalid_password_reset`) throws an `ApiError`.
 */
export async function resetPassword(key: string, password: string): Promise<void> {
  const response = await sendApiRequest(`${ALLAUTH_BROWSER_API}/auth/password/reset`, {
    method: "POST",
    body: { key, password },
  });

  // 401: the password changed and nobody is logged in. 200: the same, in a browser that was
  // logged in when the link was opened.
  if (response.status === HTTP_NOT_LOGGED_IN || response.status === HTTP_OK) {
    return;
  }
  throw errorFromResponse(response);
}

/** Log out of this browser. */
export async function logOut(): Promise<void> {
  const response = await sendApiRequest(`${ALLAUTH_BROWSER_API}/auth/session`, { method: "DELETE" });

  // After logging out nobody is logged in, so allauth answers 401: that's the success answer.
  if (response.status === HTTP_NOT_LOGGED_IN) {
    return;
  }
  throw errorFromResponse(response);
}

/**
 * Start a Google or Discord login. This has to be a real form post, not `fetch`: the browser
 * leaves Oinkcast for the provider's page and comes back afterwards.
 *
 * allauth always sends the player back to the login page: logged in (the page then goes
 * home), or with `?error=<code>` when it didn't work (e.g. `email_in_use`).
 *
 * Needs the CSRF cookie, which the login page already has from loading /api/config.
 */
export function startProviderLogin(provider: string): void {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = `${API_URL}${ALLAUTH_BROWSER_API}/auth/provider/redirect`;

  addHiddenField(form, "provider", provider);
  addHiddenField(form, "process", "login");
  addHiddenField(form, "callback_url", `${window.location.origin}${LOGIN_PAGE_PATH}`);
  addHiddenField(form, "csrfmiddlewaretoken", readCookie(CSRF_COOKIE_NAME) ?? "");

  document.body.append(form);
  form.submit();
}

/** The account email in allauth's answer to a reset key check: `{ data: { user: { email } } }`. */
function readAccountEmail(body: unknown): string {
  if (!isRecord(body) || !isRecord(body.data) || !isRecord(body.data.user)) {
    throw new ApiError("unexpected_response", UNEXPECTED_ERROR_MESSAGE, HTTP_OK);
  }

  const email = body.data.user.email;
  if (typeof email !== "string") {
    throw new ApiError("unexpected_response", UNEXPECTED_ERROR_MESSAGE, HTTP_OK);
  }
  return email;
}

function addHiddenField(form: HTMLFormElement, name: string, value: string): void {
  const input = document.createElement("input");
  input.type = "hidden";
  input.name = name;
  input.value = value;
  form.append(input);
}
