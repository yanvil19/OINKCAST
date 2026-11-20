import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { fakeApi } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";

const VERIFY_EMAIL_REQUEST = "POST /_allauth/browser/v1/auth/email/verify";
const EMAIL_KEY = "NQ:1xUQIL:6MfcP_3nQMlDj5v7C3UY0c";

describe("VerifyEmailPage", () => {
  it("confirms the email with the key from the link, then asks the player to log in", async () => {
    const sentRequests = fakeApi({
      // Confirmed, but nobody is logged in: allauth answers 401 without a pending step.
      [VERIFY_EMAIL_REQUEST]: {
        status: 401,
        body: {
          status: 401,
          data: { flows: [{ id: "login" }, { id: "signup" }] },
          meta: { is_authenticated: false },
        },
      },
    });

    renderApp(`/verify-email/${EMAIL_KEY}`);

    expect(await screen.findByRole("heading", { name: "Your email is verified!" })).toBeInTheDocument();
    // The top bar has its own "Log in" link, so look in the page itself.
    const page = within(screen.getByRole("main"));
    expect(page.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
    const verifyRequests = sentRequests.filter(
      (request) => request.path === "/_allauth/browser/v1/auth/email/verify",
    );
    expect(verifyRequests).toHaveLength(1);
    expect(verifyRequests[0]?.body).toEqual({ key: EMAIL_KEY });
  });

  it("says the link expired when the key is too old or already used", async () => {
    fakeApi({
      [VERIFY_EMAIL_REQUEST]: {
        status: 400,
        body: {
          status: 400,
          errors: [{ code: "invalid_or_expired_key", message: "Invalid or expired key.", param: "key" }],
        },
      },
    });

    renderApp(`/verify-email/${EMAIL_KEY}`);

    expect(await screen.findByRole("heading", { name: "This link expired" })).toBeInTheDocument();
    // The top bar has its own "Log in" link, so look in the page itself.
    const page = within(screen.getByRole("main"));
    expect(page.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
  });
});
