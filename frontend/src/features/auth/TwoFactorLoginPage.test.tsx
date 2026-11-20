import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { fakeApi, NO_LOGIN_STEP_ANSWER, NOT_LOGGED_IN_ANSWER, type FakeAnswer } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { sampleMe } from "../../test/sampleData";

const SESSION_REQUEST = "GET /_allauth/browser/v1/auth/session";
const CODE_REQUEST = "POST /_allauth/browser/v1/auth/2fa/authenticate";

/** allauth's answer after the password of an account with 2FA: the code comes next. */
const WAITING_FOR_CODE_ANSWER: FakeAnswer = {
  status: 401,
  body: {
    status: 401,
    data: {
      flows: [
        { id: "login" },
        { id: "mfa_authenticate", is_pending: true, types: ["recovery_codes", "totp"] },
      ],
    },
    meta: { is_authenticated: false },
  },
};

describe("TwoFactorLoginPage", () => {
  it("logs in with the code from the authenticator app, then goes to the landing page", async () => {
    let isLoggedIn = false;
    const sentRequests = fakeApi({
      "GET /api/me": () =>
        isLoggedIn
          ? { status: 200, body: sampleMe({ username: "test_admin", is_admin: true }) }
          : NOT_LOGGED_IN_ANSWER,
      [SESSION_REQUEST]: WAITING_FOR_CODE_ANSWER,
      [CODE_REQUEST]: () => {
        isLoggedIn = true;
        return { status: 200, body: { status: 200, meta: { is_authenticated: true } } };
      },
    });
    const { user, router } = renderApp("/login/2fa");

    await user.type(await screen.findByLabelText("Code"), "123456");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/admin"));
    const codeRequest = sentRequests.find(
      (request) => request.path === "/_allauth/browser/v1/auth/2fa/authenticate",
    );
    expect(codeRequest?.body).toEqual({ code: "123456" });
  });

  it("explains that codes change when the code is wrong", async () => {
    fakeApi({
      [SESSION_REQUEST]: WAITING_FOR_CODE_ANSWER,
      [CODE_REQUEST]: {
        status: 400,
        body: {
          status: 400,
          errors: [{ code: "incorrect_code", message: "Incorrect code.", param: "code" }],
        },
      },
    });
    const { user } = renderApp("/login/2fa");

    await user.type(await screen.findByLabelText("Code"), "000000");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That code didn't work. Codes change every 30 seconds, so type the newest one.",
    );
  });

  it("says the login timed out when allauth stopped waiting for the code", async () => {
    fakeApi({ [SESSION_REQUEST]: WAITING_FOR_CODE_ANSWER, [CODE_REQUEST]: NO_LOGIN_STEP_ANSWER });
    const { user } = renderApp("/login/2fa");

    await user.type(await screen.findByLabelText("Code"), "123456");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("This login timed out.");
  });

  it("sends visitors who didn't type their password first to the login page", async () => {
    fakeApi();

    const { router } = renderApp("/login/2fa");

    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
  });

  it("ends the half-done login to log in with another account", async () => {
    let isWaitingForCode = true;
    const sentRequests = fakeApi({
      [SESSION_REQUEST]: () => (isWaitingForCode ? WAITING_FOR_CODE_ANSWER : NO_LOGIN_STEP_ANSWER),
      "DELETE /_allauth/browser/v1/auth/session": () => {
        isWaitingForCode = false;
        return NO_LOGIN_STEP_ANSWER;
      },
    });
    const { user, router } = renderApp("/login/2fa");

    await user.click(await screen.findByRole("button", { name: "Log in with another account" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
    expect(await screen.findByLabelText("Email")).toBeInTheDocument();
    expect(sentRequests.some((request) => request.method === "DELETE")).toBe(true);
  });

  it("is where the login page sends a Google login that's waiting for the code", async () => {
    // Google and Discord logins come back to /login, also when the account has 2FA.
    fakeApi({ [SESSION_REQUEST]: WAITING_FOR_CODE_ANSWER });

    const { router } = renderApp("/login");

    await waitFor(() => expect(router.state.location.pathname).toBe("/login/2fa"));
    expect(await screen.findByLabelText("Code")).toBeInTheDocument();
  });
});
