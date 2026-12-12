import { screen, waitFor } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { fakeApi, NO_LOGIN_STEP_ANSWER, NOT_LOGGED_IN_ANSWER, type FakeAnswer } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { sampleMe, sampleNewPlayer, sampleSiteConfig } from "../../test/sampleData";

const LOGIN_REQUEST = "POST /_allauth/browser/v1/auth/login";

const LOGGED_IN_ANSWER: FakeAnswer = {
  status: 200,
  body: {
    status: 200,
    data: { user: { id: 1, email: "oinker@example.com" } },
    meta: { is_authenticated: true },
  },
};

/** allauth's answer when the password was right but one more login step is needed. */
function pendingStepAnswer(stepId: string): FakeAnswer {
  return {
    status: 401,
    body: {
      status: 401,
      data: { flows: [{ id: "login" }, { id: stepId, is_pending: true }] },
      meta: { is_authenticated: false },
    },
  };
}

async function logInWithEmail(user: UserEvent) {
  await user.type(await screen.findByLabelText("Email"), "oinker@example.com");
  await user.type(screen.getByLabelText("Password"), "oink-oink-123");
  await user.click(screen.getByRole("button", { name: "Log in" }));
}

describe("LoginPage", () => {
  it("logs in with email and password, then goes home showing the player", async () => {
    let isLoggedIn = false;
    const sentRequests = fakeApi({
      "GET /api/me": () =>
        isLoggedIn ? { status: 200, body: sampleMe({ username: "oinker" }) } : NOT_LOGGED_IN_ANSWER,
      [LOGIN_REQUEST]: () => {
        isLoggedIn = true;
        return LOGGED_IN_ANSWER;
      },
    });
    const { user, router } = renderApp("/login");

    await logInWithEmail(user);

    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(await screen.findByRole("heading", { name: "Welcome back, oinker" })).toBeInTheDocument();
    const loginRequest = sentRequests.find((request) => request.path === "/_allauth/browser/v1/auth/login");
    expect(loginRequest?.body).toEqual({ email: "oinker@example.com", password: "oink-oink-123" });
  });

  it("sends an admin to the admin dashboard after logging in", async () => {
    let isLoggedIn = false;
    fakeApi({
      "GET /api/me": () =>
        isLoggedIn
          ? { status: 200, body: sampleMe({ username: "test_admin", is_admin: true }) }
          : NOT_LOGGED_IN_ANSWER,
      [LOGIN_REQUEST]: () => {
        isLoggedIn = true;
        return LOGGED_IN_ANSWER;
      },
    });
    const { user, router } = renderApp("/login");

    await logInWithEmail(user);

    await waitFor(() => expect(router.state.location.pathname).toBe("/admin"));
  });

  it("sends a new player to the welcome step after their first login", async () => {
    let isLoggedIn = false;
    fakeApi({
      "GET /api/me": () => (isLoggedIn ? { status: 200, body: sampleNewPlayer() } : NOT_LOGGED_IN_ANSWER),
      [LOGIN_REQUEST]: () => {
        isLoggedIn = true;
        return LOGGED_IN_ANSWER;
      },
    });
    const { user, router } = renderApp("/login");

    await logInWithEmail(user);

    await waitFor(() => expect(router.state.location.pathname).toBe("/welcome"));
  });

  it("shows a friendly message when the email and password don't match", async () => {
    fakeApi({
      [LOGIN_REQUEST]: {
        status: 400,
        body: {
          status: 400,
          errors: [
            {
              code: "email_password_mismatch",
              message: "The email address and/or password you specified are not correct.",
              param: "password",
            },
          ],
        },
      },
    });
    const { user } = renderApp("/login");

    await logInWithEmail(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That email and password don't match. Try again.",
    );
  });

  it("asks the player to verify their email when the account isn't verified yet", async () => {
    fakeApi({ [LOGIN_REQUEST]: pendingStepAnswer("verify_email") });
    const { user, router } = renderApp("/login");

    await logInWithEmail(user);

    expect(await screen.findByRole("status")).toHaveTextContent("We sent a link to verify your email.");
    expect(router.state.location.pathname).toBe("/login");
  });

  it("goes to the 2FA step for accounts with 2FA", async () => {
    let hasTypedPassword = false;
    fakeApi({
      [LOGIN_REQUEST]: () => {
        hasTypedPassword = true;
        return pendingStepAnswer("mfa_authenticate");
      },
      "GET /_allauth/browser/v1/auth/session": () =>
        hasTypedPassword ? pendingStepAnswer("mfa_authenticate") : NO_LOGIN_STEP_ANSWER,
    });
    const { user, router } = renderApp("/login");

    await logInWithEmail(user);

    await waitFor(() => expect(router.state.location.pathname).toBe("/login/2fa"));
    expect(await screen.findByRole("heading", { name: "Enter your code" })).toBeInTheDocument();
  });

  it("tells a player whose account is switched off that it can't log in", async () => {
    // allauth's answer for a banned account with the right password: no step is pending.
    fakeApi({
      [LOGIN_REQUEST]: {
        status: 401,
        body: {
          status: 401,
          data: { flows: [{ id: "login" }, { id: "signup" }] },
          meta: { is_authenticated: false },
        },
      },
    });
    const { user } = renderApp("/login");

    await logInWithEmail(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("This account can't log in right now.");
  });

  it("asks the player to wait after too many tries", async () => {
    fakeApi({ [LOGIN_REQUEST]: { status: 429, body: { status: 429 } } });
    const { user } = renderApp("/login");

    await logInWithEmail(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Too many tries. Wait a few minutes and try again.",
    );
  });

  it("shows a button for each login provider the server offers", async () => {
    fakeApi({
      "GET /api/config": { status: 200, body: sampleSiteConfig({ login_providers: ["discord", "google"] }) },
    });

    renderApp("/login");

    expect(await screen.findByRole("button", { name: "Continue with Discord" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeInTheDocument();
  });

  it("starts a Google login by sending the browser to allauth with a form", async () => {
    document.cookie = "csrftoken=token-from-cookie; path=/";
    fakeApi({ "GET /api/config": { status: 200, body: sampleSiteConfig({ login_providers: ["google"] }) } });
    // jsdom can't leave the page, so catch the form instead of submitting it.
    const submittedForms: HTMLFormElement[] = [];
    vi.spyOn(HTMLFormElement.prototype, "submit").mockImplementation(function (this: HTMLFormElement) {
      submittedForms.push(this);
    });
    const { user } = renderApp("/login");

    await user.click(await screen.findByRole("button", { name: "Continue with Google" }));

    const [form] = submittedForms;
    if (form === undefined) {
      throw new Error("No form was submitted.");
    }
    const formFields = new FormData(form);
    expect(form.action).toMatch(/\/_allauth\/browser\/v1\/auth\/provider\/redirect$/);
    expect(formFields.get("provider")).toBe("google");
    expect(formFields.get("process")).toBe("login");
    expect(formFields.get("callback_url")).toBe(`${window.location.origin}/login`);
    expect(formFields.get("csrfmiddlewaretoken")).toBe("token-from-cookie");
  });

  it("explains that the email already has an account when a Google login comes back with email_in_use", async () => {
    renderApp("/login?error=email_in_use&error_process=login");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This email already has an Oinkcast account. Log in with your email and password.",
    );
  });

  it("sends a player who is already logged in to the home page", async () => {
    fakeApi({ "GET /api/me": { status: 200, body: sampleMe() } });

    const { router } = renderApp("/login");

    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
  });
});
