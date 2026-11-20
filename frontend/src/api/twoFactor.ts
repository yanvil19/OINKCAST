/**
 * Setting up and managing two-factor login (an authenticator app plus recovery codes) through
 * allauth's MFA API. Admins need it to use the admin area (SECURITY.md section 22).
 *
 * Every change needs a recent "confirm it's you" (see reauthentication.ts). Without one, these
 * functions throw an `ApiError` with the code `reauthentication_required`.
 */
import { ALLAUTH_BROWSER_API, allauthError, HTTP_NOT_FOUND, HTTP_OK, removeSpaces } from "./allauth";
import { ApiError, isRecord, sendApiRequest, UNEXPECTED_ERROR_MESSAGE } from "./client";

const AUTHENTICATORS_API = `${ALLAUTH_BROWSER_API}/account/authenticators`;

/** What the authenticator app needs: a link to show as a QR code, and the same secret to type in by hand. */
export type AuthenticatorAppSetup = {
  secret: string;
  setupUrl: string;
};

/** How many recovery codes are left to use. */
export type RecoveryCodeCount = {
  unused: number;
  total: number;
};

/**
 * Start setting up the authenticator app. Each call makes a new secret, which allauth keeps in
 * this login session until 2FA is turned on with a code from the app.
 */
export async function startAuthenticatorAppSetup(): Promise<AuthenticatorAppSetup> {
  const response = await sendApiRequest(`${AUTHENTICATORS_API}/totp`);

  // allauth answers 404 ("no authenticator app yet") with the new secret.
  if (response.status !== HTTP_NOT_FOUND) {
    throw allauthError(response);
  }

  const body = response.body;
  if (!isRecord(body) || !isRecord(body.meta)) {
    throw unexpectedAnswer(response.status);
  }
  const { secret, totp_url: setupUrl } = body.meta;
  if (typeof secret !== "string" || typeof setupUrl !== "string") {
    throw unexpectedAnswer(response.status);
  }
  return { secret, setupUrl };
}

/**
 * Turn 2FA on with the first code the app shows. allauth makes the recovery codes at the same
 * time and emails the player that 2FA is on. A wrong code throws `incorrect_code`.
 */
export async function turnOnTwoFactor(code: string): Promise<void> {
  const response = await sendApiRequest(`${AUTHENTICATORS_API}/totp`, {
    method: "POST",
    body: { code: removeSpaces(code) },
  });

  if (response.status !== HTTP_OK) {
    throw allauthError(response);
  }
}

/** Turn 2FA off. This removes the authenticator app and the recovery codes. */
export async function turnOffTwoFactor(): Promise<void> {
  const response = await sendApiRequest(`${AUTHENTICATORS_API}/totp`, { method: "DELETE" });

  if (response.status !== HTTP_OK) {
    throw allauthError(response);
  }
}

/** The recovery codes that haven't been used yet. */
export async function fetchRecoveryCodes(): Promise<string[]> {
  const response = await sendApiRequest(`${AUTHENTICATORS_API}/recovery-codes`);

  if (response.status !== HTTP_OK) {
    throw allauthError(response);
  }
  return readUnusedCodes(response.body);
}

/** Replace the recovery codes with new ones. The old ones stop working. */
export async function makeNewRecoveryCodes(): Promise<string[]> {
  const response = await sendApiRequest(`${AUTHENTICATORS_API}/recovery-codes`, {
    method: "POST",
    body: {},
  });

  if (response.status !== HTTP_OK) {
    throw allauthError(response);
  }
  return readUnusedCodes(response.body);
}

/** How many recovery codes are left, or null when there are none (2FA is off). No "confirm it's you" needed. */
export async function fetchRecoveryCodeCount(): Promise<RecoveryCodeCount | null> {
  const response = await sendApiRequest(AUTHENTICATORS_API);

  if (response.status !== HTTP_OK) {
    throw allauthError(response);
  }

  const body = response.body;
  if (!isRecord(body) || !Array.isArray(body.data)) {
    throw unexpectedAnswer(response.status);
  }

  for (const authenticator of body.data) {
    if (!isRecord(authenticator) || authenticator.type !== "recovery_codes") {
      continue;
    }
    const { unused_code_count: unused, total_code_count: total } = authenticator;
    if (typeof unused !== "number" || typeof total !== "number") {
      throw unexpectedAnswer(response.status);
    }
    return { unused, total };
  }
  return null;
}

/** The codes in allauth's recovery codes answer: `{ data: { unused_codes: [...] } }`. */
function readUnusedCodes(body: unknown): string[] {
  if (!isRecord(body) || !isRecord(body.data) || !Array.isArray(body.data.unused_codes)) {
    throw unexpectedAnswer(HTTP_OK);
  }

  const codes: string[] = [];
  for (const code of body.data.unused_codes) {
    if (typeof code === "string") {
      codes.push(code);
    }
  }
  return codes;
}

function unexpectedAnswer(status: number): ApiError {
  return new ApiError("unexpected_response", UNEXPECTED_ERROR_MESSAGE, status);
}
