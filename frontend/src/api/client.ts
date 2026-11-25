/**
 * The one place that talks to the Django backend (FRONTEND.md section 5).
 *
 * - Sends the login cookie with every request (`credentials: "include"`).
 * - Adds the CSRF token to requests that change data, so Django accepts them.
 * - Turns every kind of failure into an `ApiError` with a stable `code` pages can check.
 */

// Empty on your laptop: Vite forwards /api and /_allauth to Django (vite.config.ts).
// In production: https://api.oinkcast.com. A slash at the end is dropped, so `${API_URL}/api/me`
// never gets two.
export const API_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

export const CSRF_COOKIE_NAME = "csrftoken";
const CSRF_HEADER_NAME = "X-CSRFToken";
// GET /api/config sets the CSRF cookie (BACKEND.md section 4, "Site").
const CSRF_COOKIE_SOURCE_PATH = "/api/config";

const TOO_MANY_REQUESTS_STATUS = 429;

const NETWORK_ERROR_MESSAGE = "Can't reach Oinkcast right now. Check your connection and try again.";
const TOO_MANY_REQUESTS_MESSAGE = "Too many tries. Wait a few minutes and try again.";
export const UNEXPECTED_ERROR_MESSAGE = "Oops! Piggy tripped. Try again?";

type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

type RequestOptions = {
  method?: HttpMethod;
  body?: unknown;
  /** Extra headers, e.g. allauth's `X-Password-Reset-Key`. */
  headers?: Record<string, string>;
};

/** What the server answered: the HTTP status and the JSON body (null when the body was empty). */
export type ApiResponse = {
  status: number;
  body: unknown;
};

/** A request that didn't work. `code` is stable (e.g. "not_enough_coins"), `message` is for players. */
export class ApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

/**
 * What to tell the player when a request fails: the server's own message (written for players,
 * e.g. "This password is too common."), or a friendly fallback for anything else.
 */
export function describeApiError(error: Error): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  return UNEXPECTED_ERROR_MESSAGE;
}

/** Send a request and return the JSON body. Any answer other than 2xx throws an `ApiError`. */
export async function apiRequest<ResponseBody>(
  path: string,
  options: RequestOptions = {},
): Promise<ResponseBody> {
  const response = await sendApiRequest(path, options);
  if (isSuccessStatus(response.status)) {
    return response.body as ResponseBody;
  }
  throw errorFromResponse(response);
}

/**
 * Send a request and return the answer, whatever its status. For allauth, where a 401 can
 * mean "one more login step". Throws only when the server can't be reached or answers with
 * something that isn't JSON.
 */
export async function sendApiRequest(path: string, options: RequestOptions = {}): Promise<ApiResponse> {
  const method = options.method ?? "GET";
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");

  let requestBody: string | undefined;
  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    requestBody = JSON.stringify(options.body);
  }

  if (method !== "GET") {
    const csrfToken = await getCsrfToken();
    if (csrfToken !== null) {
      headers.set(CSRF_HEADER_NAME, csrfToken);
    }
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: requestBody,
      credentials: "include",
    });
  } catch {
    throw new ApiError("network_error", NETWORK_ERROR_MESSAGE, 0);
  }

  const body = await readJsonBody(response);
  return { status: response.status, body };
}

/**
 * Turn a failed answer into an `ApiError`.
 * - Our endpoints answer `{ code, message }` (BACKEND.md section 7).
 * - allauth answers `{ status, errors: [{ code, message }] }`, or only `{ status: 429 }` when throttled.
 * - The email limit guard answers allauth requests with our format (`email_limit_reached`).
 */
export function errorFromResponse(response: ApiResponse): ApiError {
  const { status, body } = response;

  if (isRecord(body)) {
    const code = readString(body, "code");
    const message = readString(body, "message");
    if (code !== null && message !== null) {
      return new ApiError(code, message, status);
    }

    const firstAllauthError = readFirstAllauthError(body);
    if (firstAllauthError !== null) {
      return new ApiError(firstAllauthError.code, firstAllauthError.message, status);
    }
  }

  if (status === TOO_MANY_REQUESTS_STATUS) {
    return new ApiError("too_many_requests", TOO_MANY_REQUESTS_MESSAGE, status);
  }
  return new ApiError("unexpected_response", UNEXPECTED_ERROR_MESSAGE, status);
}

/** The value of a cookie this page can read, or null. */
export function readCookie(name: string): string | null {
  for (const cookie of document.cookie.split("; ")) {
    const [cookieName, ...valueParts] = cookie.split("=");
    if (cookieName === name) {
      return decodeURIComponent(valueParts.join("="));
    }
  }
  return null;
}

/**
 * The CSRF token, asking the server for one first if this browser doesn't have it yet.
 * Read fresh every time: Django gives a new token after each login.
 */
async function getCsrfToken(): Promise<string | null> {
  const savedToken = readCookie(CSRF_COOKIE_NAME);
  if (savedToken !== null) {
    return savedToken;
  }

  await sendApiRequest(CSRF_COOKIE_SOURCE_PATH);
  return readCookie(CSRF_COOKIE_NAME);
}

async function readJsonBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text === "") {
    return null;
  }

  try {
    return JSON.parse(text);
  } catch {
    // Not JSON: e.g. Django's HTML page for a failed CSRF check, or a proxy error page.
    throw new ApiError("unexpected_response", UNEXPECTED_ERROR_MESSAGE, response.status);
  }
}

function readFirstAllauthError(body: Record<string, unknown>): { code: string; message: string } | null {
  const errors = body.errors;
  if (!Array.isArray(errors)) {
    return null;
  }

  const firstError: unknown = errors[0];
  if (!isRecord(firstError)) {
    return null;
  }

  const code = readString(firstError, "code");
  const message = readString(firstError, "message");
  if (code === null || message === null) {
    return null;
  }
  return { code, message };
}

function isSuccessStatus(status: number): boolean {
  return status >= 200 && status < 300;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  if (typeof value === "string") {
    return value;
  }
  return null;
}
