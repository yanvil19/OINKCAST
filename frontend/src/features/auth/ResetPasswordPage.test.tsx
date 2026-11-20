import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { fakeApi, type FakeAnswer } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";

const RESET_REQUEST = "/_allauth/browser/v1/auth/password/reset";
const KEY_CHECK_REQUEST = `GET ${RESET_REQUEST}`;
const NEW_PASSWORD_REQUEST = `POST ${RESET_REQUEST}`;
const RESET_KEY = "5-didcrj-f8847e70e0ea71ffcb70a0a17a3a5a03";
const ACCOUNT_EMAIL = "forgetful-oinker@example.com";

/** allauth's answer to a key check for a link that still works. */
const WORKING_KEY_ANSWER: FakeAnswer = {
  status: 200,
  body: {
    status: 200,
    data: { user: { id: 5, display: "piggy_7ctzkn", email: ACCOUNT_EMAIL, has_usable_password: true } },
  },
};

/** allauth's answer for a key that's too old, already used, or made up. */
const EXPIRED_KEY_ANSWER: FakeAnswer = {
  status: 400,
  body: {
    status: 400,
    errors: [
      { code: "invalid_password_reset", message: "The password reset token was invalid.", param: "key" },
    ],
  },
};

/** allauth's answer once the password changed: nobody is logged in. */
const PASSWORD_CHANGED_ANSWER: FakeAnswer = {
  status: 401,
  body: {
    status: 401,
    data: { flows: [{ id: "login" }, { id: "signup" }] },
    meta: { is_authenticated: false },
  },
};

async function pickNewPassword(user: UserEvent, password: string, passwordAgain: string) {
  await user.type(await screen.findByLabelText("New password"), password);
  await user.type(screen.getByLabelText("Type it again"), passwordAgain);
  await user.click(screen.getByRole("button", { name: "Save new password" }));
}

describe("ResetPasswordPage", () => {
  it("checks the link, saves the new password, then asks the player to log in", async () => {
    const sentRequests = fakeApi({
      [KEY_CHECK_REQUEST]: WORKING_KEY_ANSWER,
      [NEW_PASSWORD_REQUEST]: PASSWORD_CHANGED_ANSWER,
    });
    const { user } = renderApp(`/reset-password/${RESET_KEY}`);

    expect(await screen.findByText(ACCOUNT_EMAIL)).toBeInTheDocument();
    await pickNewPassword(user, "Oink-Again-2026!", "Oink-Again-2026!");

    expect(await screen.findByRole("heading", { name: "Password changed!" })).toBeInTheDocument();
    // The top bar has its own "Log in" link, so look in the page itself.
    const page = within(screen.getByRole("main"));
    expect(page.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
    const keyCheck = sentRequests.find(
      (request) => request.method === "GET" && request.path === RESET_REQUEST,
    );
    expect(keyCheck?.headers.get("X-Password-Reset-Key")).toBe(RESET_KEY);
    const newPasswordRequest = sentRequests.find(
      (request) => request.method === "POST" && request.path === RESET_REQUEST,
    );
    expect(newPasswordRequest?.body).toEqual({ key: RESET_KEY, password: "Oink-Again-2026!" });
  });

  it("says the link expired before asking for a new password", async () => {
    fakeApi({ [KEY_CHECK_REQUEST]: EXPIRED_KEY_ANSWER });

    renderApp(`/reset-password/${RESET_KEY}`);

    expect(await screen.findByRole("heading", { name: "This link expired" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Get a new link" })).toHaveAttribute("href", "/forgot-password");
    expect(screen.queryByLabelText("New password")).not.toBeInTheDocument();
  });

  it("doesn't save the password when the two don't match", async () => {
    const sentRequests = fakeApi({ [KEY_CHECK_REQUEST]: WORKING_KEY_ANSWER });
    const { user } = renderApp(`/reset-password/${RESET_KEY}`);

    await pickNewPassword(user, "Oink-Again-2026!", "Oink-Agian-2026!");

    expect(await screen.findByRole("alert")).toHaveTextContent("The two passwords don't match.");
    expect(sentRequests.some((request) => request.method === "POST" && request.path === RESET_REQUEST)).toBe(
      false,
    );
  });

  it("shows the server's message when the new password is too weak", async () => {
    fakeApi({
      [KEY_CHECK_REQUEST]: WORKING_KEY_ANSWER,
      [NEW_PASSWORD_REQUEST]: {
        status: 400,
        body: {
          status: 400,
          errors: [
            { code: "password_too_common", message: "This password is too common.", param: "password" },
          ],
        },
      },
    });
    const { user } = renderApp(`/reset-password/${RESET_KEY}`);

    await pickNewPassword(user, "password123", "password123");

    expect(await screen.findByRole("alert")).toHaveTextContent("This password is too common.");
  });

  it("says the link expired when it stops working before the password is saved", async () => {
    // e.g. the link was used in another tab while this one was open.
    fakeApi({ [KEY_CHECK_REQUEST]: WORKING_KEY_ANSWER, [NEW_PASSWORD_REQUEST]: EXPIRED_KEY_ANSWER });
    const { user } = renderApp(`/reset-password/${RESET_KEY}`);

    await pickNewPassword(user, "Oink-Again-2026!", "Oink-Again-2026!");

    expect(await screen.findByRole("heading", { name: "This link expired" })).toBeInTheDocument();
  });
});
