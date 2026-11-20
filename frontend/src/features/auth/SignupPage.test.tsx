import { act, screen, waitFor } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeApi, type FakeAnswer } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { sampleMe, sampleSiteConfig } from "../../test/sampleData";
import { RESEND_COOLDOWN_SECONDS } from "./useResendCooldown";

const SIGNUP_REQUEST = "POST /_allauth/browser/v1/auth/signup";
const LOGIN_REQUEST = "POST /_allauth/browser/v1/auth/login";

/** allauth's answer when the account is made (or the email already had one) and needs verifying. */
const VERIFY_EMAIL_PENDING_ANSWER: FakeAnswer = {
  status: 401,
  body: {
    status: 401,
    data: { flows: [{ id: "login" }, { id: "signup" }, { id: "verify_email", is_pending: true }] },
    meta: { is_authenticated: false },
  },
};

/** allauth's answer to a bad sign-up or login, e.g. a weak password. */
function allauthErrorAnswer(code: string, message: string, param: string): FakeAnswer {
  return { status: 400, body: { status: 400, errors: [{ code, message, param }] } };
}

async function signUpWithEmail(user: UserEvent) {
  await user.type(await screen.findByLabelText("Email"), "new-oinker@example.com");
  await user.type(screen.getByLabelText("Password"), "Oink-Oink-2026!");
  await user.click(screen.getByRole("button", { name: "Sign up" }));
}

describe("SignupPage", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("signs up with email and password, then asks the player to check their inbox", async () => {
    const sentRequests = fakeApi({ [SIGNUP_REQUEST]: VERIFY_EMAIL_PENDING_ANSWER });
    const { user } = renderApp("/signup");

    await signUpWithEmail(user);

    expect(await screen.findByRole("heading", { name: "Check your inbox!" })).toBeInTheDocument();
    expect(screen.getByText("new-oinker@example.com")).toBeInTheDocument();
    const signupRequest = sentRequests.find((request) => request.path === "/_allauth/browser/v1/auth/signup");
    expect(signupRequest?.body).toEqual({ email: "new-oinker@example.com", password: "Oink-Oink-2026!" });
  });

  it("shows the server's message when the password is too weak", async () => {
    fakeApi({
      [SIGNUP_REQUEST]: allauthErrorAnswer("password_too_common", "This password is too common.", "password"),
    });
    const { user } = renderApp("/signup");

    await signUpWithEmail(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("This password is too common.");
  });

  it("keeps the resend button waiting for 3 minutes after an email was sent", async () => {
    // Only the clock and the countdown's ticks are faked, so typing and clicking work as usual.
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    fakeApi({ [SIGNUP_REQUEST]: VERIFY_EMAIL_PENDING_ANSWER });
    const { user } = renderApp("/signup");
    await signUpWithEmail(user);

    const waitingButton = await screen.findByRole("button", { name: "Resend email in 3:00" });
    expect(waitingButton).toBeDisabled();

    act(() => vi.advanceTimersByTime(RESEND_COOLDOWN_SECONDS * 1000));

    expect(screen.getByRole("button", { name: "Resend email" })).toBeEnabled();
  });

  it("resends the verification email by logging in with the details the player signed up with", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    const sentRequests = fakeApi({
      [SIGNUP_REQUEST]: VERIFY_EMAIL_PENDING_ANSWER,
      [LOGIN_REQUEST]: VERIFY_EMAIL_PENDING_ANSWER,
    });
    const { user } = renderApp("/signup");
    await signUpWithEmail(user);
    await screen.findByRole("heading", { name: "Check your inbox!" });
    act(() => vi.advanceTimersByTime(RESEND_COOLDOWN_SECONDS * 1000));

    await user.click(screen.getByRole("button", { name: "Resend email" }));

    expect(await screen.findByRole("status")).toHaveTextContent("We sent a new link.");
    expect(screen.getByRole("button", { name: "Resend email in 3:00" })).toBeDisabled();
    const loginRequest = sentRequests.find((request) => request.path === "/_allauth/browser/v1/auth/login");
    expect(loginRequest?.body).toEqual({ email: "new-oinker@example.com", password: "Oink-Oink-2026!" });
  });

  it("answers a resend for an email that already had an account like any other resend", async () => {
    // Sign-up never says which emails have accounts, so the resend doesn't either.
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    fakeApi({
      [SIGNUP_REQUEST]: VERIFY_EMAIL_PENDING_ANSWER,
      [LOGIN_REQUEST]: allauthErrorAnswer(
        "email_password_mismatch",
        "The email address and/or password you specified are not correct.",
        "password",
      ),
    });
    const { user } = renderApp("/signup");
    await signUpWithEmail(user);
    await screen.findByRole("heading", { name: "Check your inbox!" });
    act(() => vi.advanceTimersByTime(RESEND_COOLDOWN_SECONDS * 1000));

    await user.click(screen.getByRole("button", { name: "Resend email" }));

    expect(await screen.findByRole("status")).toHaveTextContent("We sent a new link.");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says Oinkcast isn't taking new players while registration is closed", async () => {
    fakeApi({ "GET /api/config": { status: 200, body: sampleSiteConfig({ registration_open: false }) } });

    renderApp("/signup");

    expect(
      await screen.findByText("Oinkcast isn't taking new players right now. Check back soon."),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
  });

  it("says sign-up is closed when the server refuses it", async () => {
    // Registration was closed after the page loaded its settings.
    fakeApi({ [SIGNUP_REQUEST]: { status: 403, body: { status: 403 } } });
    const { user } = renderApp("/signup");

    await signUpWithEmail(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Oinkcast isn't taking new players right now. Check back soon.",
    );
  });

  it("sends a player who is already logged in to their landing page", async () => {
    fakeApi({ "GET /api/me": { status: 200, body: sampleMe() } });

    const { router } = renderApp("/signup");

    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
  });
});
