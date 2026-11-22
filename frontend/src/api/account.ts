/**
 * Account settings (FRONTEND.md section 6): the username and account deletion go through our
 * API; the password and email through django-allauth's headless API. allauth only allows email
 * changes within 5 minutes of "confirm it's you", and our API asks the same before deleting an
 * account: both throw an `ApiError` with `reauthentication_required` then.
 */
import { ALLAUTH_BROWSER_API, allauthError, HTTP_OK } from "./allauth";
import { apiRequest, ApiError, isRecord, sendApiRequest, UNEXPECTED_ERROR_MESSAGE } from "./client";
import type { Me } from "./me";

/** One of the account's email addresses, as allauth lists them. */
export type EmailAddress = {
  email: string;
  primary: boolean;
  verified: boolean;
};

/**
 * Change my username (once every 30 days). Throws an `ApiError` such as `username_taken` or
 * `username_change_too_soon`. Answers with the updated player.
 */
export function changeUsername(username: string): Promise<Me> {
  return apiRequest<Me>("/api/me/username", { method: "PATCH", body: { username } });
}

/**
 * Share my country for the landing page's world map, or stop sharing it with "". Throws an
 * `ApiError` (`unknown_country`) for a code not on the list. Answers with the updated player.
 */
export function changeCountry(country: string): Promise<Me> {
  return apiRequest<Me>("/api/me/country", { method: "PUT", body: { country } });
}

/**
 * Change my password (email accounts). A wrong current password or a weak new one throws an
 * `ApiError`. allauth emails "Your password was changed".
 */
export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  const response = await sendApiRequest(`${ALLAUTH_BROWSER_API}/account/password/change`, {
    method: "POST",
    body: { current_password: currentPassword, new_password: newPassword },
  });

  if (response.status !== HTTP_OK) {
    throw allauthError(response);
  }
}

/** The account's email addresses: the one in use, and a new one waiting to be confirmed. */
export async function fetchEmailAddresses(): Promise<EmailAddress[]> {
  const response = await sendApiRequest(`${ALLAUTH_BROWSER_API}/account/email`);

  if (response.status !== HTTP_OK) {
    throw allauthError(response);
  }
  return readEmailAddresses(response.body);
}

/**
 * Start changing my email: allauth emails a link to the new address. The email only changes
 * once the link is opened (`ACCOUNT_CHANGE_EMAIL`), and the old address gets a notice.
 */
export async function requestEmailChange(newEmail: string): Promise<EmailAddress[]> {
  const response = await sendApiRequest(`${ALLAUTH_BROWSER_API}/account/email`, {
    method: "POST",
    body: { email: newEmail },
  });

  if (response.status !== HTTP_OK) {
    throw allauthError(response);
  }
  return readEmailAddresses(response.body);
}

/**
 * Delete my account: type the username to confirm. The server removes my personal data and logs
 * me out. Throws `username_mismatch`, `reauthentication_required` or `admin_cannot_delete_account`.
 */
export async function deleteMyAccount(confirmUsername: string): Promise<void> {
  await apiRequest("/api/me/delete", { method: "POST", body: { confirm_username: confirmUsername } });
}

/** allauth answers `{ status: 200, data: [{ email, primary, verified }] }`. */
function readEmailAddresses(body: unknown): EmailAddress[] {
  if (!isRecord(body) || !Array.isArray(body.data)) {
    throw new ApiError("unexpected_response", UNEXPECTED_ERROR_MESSAGE, HTTP_OK);
  }

  const addresses: EmailAddress[] = [];
  for (const item of body.data) {
    if (isRecord(item) && typeof item.email === "string") {
      addresses.push({ email: item.email, primary: item.primary === true, verified: item.verified === true });
    }
  }
  return addresses;
}
