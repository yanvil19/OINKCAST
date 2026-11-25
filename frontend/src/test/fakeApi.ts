import { vi } from "vitest";

import { sampleLandingStats, sampleMyRoomsPage, sampleSiteConfig } from "./sampleData";

/** One answer from the fake backend: an HTTP status and a JSON body. */
export type FakeAnswer = {
  status: number;
  body: unknown;
};

/** A request the app sent to the fake backend. */
export type SentRequest = {
  method: string;
  path: string;
  /** The query string, e.g. `query.get("username")`. */
  query: URLSearchParams;
  headers: Headers;
  body: unknown;
};

/**
 * Answers by "METHOD /path" (without the query string), e.g. "POST /_allauth/browser/v1/auth/login".
 * A function answers each request fresh, for answers that change during a test. It can also
 * answer later (a promise), e.g. to play a server that is slow to wake up.
 */
export type FakeAnswers = Record<
  string,
  FakeAnswer | ((request: SentRequest) => FakeAnswer | Promise<FakeAnswer>)
>;

export const NOT_LOGGED_IN_ANSWER: FakeAnswer = {
  status: 401,
  body: { code: "not_logged_in", message: "Please log in first.", details: {} },
};

/** allauth's answer to "who is logged in?" for a visitor who isn't logging in. */
export const NO_LOGIN_STEP_ANSWER: FakeAnswer = {
  status: 401,
  body: {
    status: 401,
    data: { flows: [{ id: "login" }, { id: "signup" }] },
    meta: { is_authenticated: false },
  },
};

// Every test starts with a visitor who isn't logged in, on a site with default settings.
// A player's home always lists their rooms: none, unless a test says otherwise. The landing
// page always gets its numbers, and logged-in players' pages say "I'm here".
const DEFAULT_ANSWERS: FakeAnswers = {
  "GET /api/me": NOT_LOGGED_IN_ANSWER,
  "GET /api/config": { status: 200, body: sampleSiteConfig() },
  "GET /_allauth/browser/v1/auth/session": NO_LOGIN_STEP_ANSWER,
  "GET /api/rooms/mine": { status: 200, body: sampleMyRoomsPage() },
  "GET /api/landing": { status: 200, body: sampleLandingStats() },
  "POST /api/me/presence": { status: 200, body: { ok: true } },
};

let unansweredRequests: string[] = [];

/**
 * Replace `fetch` with a fake Django backend for the current test, so tests never reach a
 * real server. Answers given here are added to (or replace) the defaults above.
 * Returns the list of requests the app sends, for checking what was sent.
 */
export function fakeApi(answers: FakeAnswers = {}): SentRequest[] {
  const allAnswers: FakeAnswers = { ...DEFAULT_ANSWERS, ...answers };
  const sentRequests: SentRequest[] = [];
  unansweredRequests = [];

  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const sentRequest = describeRequest(input, init);
    sentRequests.push(sentRequest);

    const requestKey = `${sentRequest.method} ${sentRequest.path}`;
    const answer = allAnswers[requestKey];
    if (answer === undefined) {
      unansweredRequests.push(requestKey);
      return jsonResponse({ status: 500, body: { code: "no_fake_answer", message: requestKey } });
    }

    if (typeof answer === "function") {
      return jsonResponse(await answer(sentRequest));
    }
    return jsonResponse(answer);
  });

  return sentRequests;
}

/** Requests the fake backend had no answer for since the test started. Empties the list. */
export function takeUnansweredRequests(): string[] {
  const requests = unansweredRequests;
  unansweredRequests = [];
  return requests;
}

function describeRequest(input: RequestInfo | URL, init: RequestInit | undefined): SentRequest {
  // Our API client always calls fetch with a path and an options object (src/api/client.ts).
  const url = new URL(String(input), window.location.origin);

  let body: unknown = null;
  if (typeof init?.body === "string") {
    body = JSON.parse(init.body);
  }

  return {
    method: init?.method ?? "GET",
    path: url.pathname,
    query: url.searchParams,
    headers: new Headers(init?.headers),
    body,
  };
}

function jsonResponse(answer: FakeAnswer): Response {
  return new Response(JSON.stringify(answer.body), {
    status: answer.status,
    headers: { "Content-Type": "application/json" },
  });
}
