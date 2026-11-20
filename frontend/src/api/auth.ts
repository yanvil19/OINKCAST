/**
 * Logging in and out through django-allauth's headless API (FRONTEND.md section 5).
 * allauth's endpoints live under /_allauth/, not /api/ (BACKEND.md section 4).
 */
import {
  API_URL,
  ApiError,
  CSRF_COOKIE_NAME,
  errorFromResponse,
  isRecord,
  readCookie,
  sendApiRequest,
} from "./client";

const ALLAUTH_BROWSER_API = "/_allauth/browser/v1";
const LOGIN_PAGE_PATH = "/login";

const HTTP_OK = 200;
// allauth answers 401 for "not logged in (yet)", listing the login step that's still missing.
const HTTP_NOT_LOGGED_IN = 401;
// allauth answers 409 when this browser is already logged in.
const HTTP_ALREADY_LOGGED_IN = 409;

// Doesn't say "banned": the same answer could come from any switched-off account.
const ACCOUNT_INACTIVE_MESSAGE =
  "This account can't log in right now. If you think that's a mistake, contact support.";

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

/** The id of the login step allauth is waiting for (e.g. "verify_email"), or null. */
function findPendingLoginStep(body: unknown): string | null {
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

function addHiddenField(form: HTMLFormElement, name: string, value: string): void {
  const input = document.createElement("input");
  input.type = "hidden";
  input.name = name;
  input.value = value;
  form.append(input);
}
