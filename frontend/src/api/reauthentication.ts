/**
 * "Confirm it's you" (allauth's reauthentication). allauth only allows changes to how a player
 * logs in (2FA, password, email) within 5 minutes of confirming, and logging in doesn't count
 * (SECURITY.md section 22). Each function throws an `ApiError` when the answer is wrong
 * (e.g. `incorrect_password`, `incorrect_code`).
 */
import { ALLAUTH_BROWSER_API, allauthError, HTTP_OK, removeSpaces } from "./allauth";
import { sendApiRequest } from "./client";

const REAUTHENTICATE_API = `${ALLAUTH_BROWSER_API}/auth/reauthenticate`;

/** Confirm with the account's password. */
export async function confirmWithPassword(password: string): Promise<void> {
  await postConfirmation(REAUTHENTICATE_API, { password });
}

/**
 * Confirm with a code from the authenticator app (or a recovery code). The admin area also
 * accepts this as "logged in with 2FA" for the rest of the session.
 */
export async function confirmWithTwoFactorCode(code: string): Promise<void> {
  await postConfirmation(`${ALLAUTH_BROWSER_API}/auth/2fa/reauthenticate`, { code: removeSpaces(code) });
}

/**
 * Email a confirmation code, for accounts without a password (Google, Discord). Throws
 * `email_limit_reached` when the daily email limit is full.
 */
export async function emailConfirmationCode(email: string): Promise<void> {
  await postConfirmation(`${REAUTHENTICATE_API}/code/request`, { email });
}

/** Confirm with the code from the email. */
export async function confirmWithEmailedCode(code: string): Promise<void> {
  await postConfirmation(`${REAUTHENTICATE_API}/code/confirm`, { code: removeSpaces(code) });
}

async function postConfirmation(path: string, body: Record<string, string>): Promise<void> {
  const response = await sendApiRequest(path, { method: "POST", body });

  if (response.status !== HTTP_OK) {
    throw allauthError(response);
  }
}
