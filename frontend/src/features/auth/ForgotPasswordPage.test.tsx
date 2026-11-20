import { screen, waitFor } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { fakeApi } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";

const RESET_REQUEST = "POST /_allauth/browser/v1/auth/password/request";
const LINK_SENT_MESSAGE = "If an account exists for this email, we sent a reset link.";

async function askForResetLink(user: UserEvent, email: string) {
  await user.type(await screen.findByLabelText("Email"), email);
  await user.click(screen.getByRole("button", { name: "Send reset link" }));
}

describe("ForgotPasswordPage", () => {
  it("opens from the login page", async () => {
    fakeApi();
    const { user, router } = renderApp("/login");

    await user.click(await screen.findByRole("link", { name: "Forgot your password?" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/forgot-password"));
    expect(screen.getByRole("heading", { name: "Forgot your password?" })).toBeInTheDocument();
  });

  it("emails a reset link and never says whether the email has an account", async () => {
    // allauth answers 200 for every email, with or without an account.
    const sentRequests = fakeApi({ [RESET_REQUEST]: { status: 200, body: { status: 200 } } });
    const { user } = renderApp("/forgot-password");

    await askForResetLink(user, "forgetful-oinker@example.com");

    expect(await screen.findByRole("status")).toHaveTextContent(LINK_SENT_MESSAGE);
    const resetRequest = sentRequests.find(
      (request) => request.path === "/_allauth/browser/v1/auth/password/request",
    );
    expect(resetRequest?.body).toEqual({ email: "forgetful-oinker@example.com" });
  });

  it("hides the sent message when the player changes the email", async () => {
    fakeApi({ [RESET_REQUEST]: { status: 200, body: { status: 200 } } });
    const { user } = renderApp("/forgot-password");
    await askForResetLink(user, "forgetful-oinker@example.com");
    await screen.findByRole("status");

    await user.type(screen.getByLabelText("Email"), "x");

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("says when emails are unavailable for today", async () => {
    fakeApi({
      [RESET_REQUEST]: {
        status: 503,
        body: {
          code: "email_limit_reached",
          message: "Piggy's mailbag is full for today. Try again tomorrow.",
          details: {},
        },
      },
    });
    const { user } = renderApp("/forgot-password");

    await askForResetLink(user, "forgetful-oinker@example.com");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Piggy's mailbag is full for today. Try again tomorrow.",
    );
  });
});
