import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Me } from "../../api/me";
import { fakeApi, NOT_LOGGED_IN_ANSWER, type FakeAnswer, type FakeAnswers } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { sampleMe } from "../../test/sampleData";

const ALLAUTH = "/_allauth/browser/v1";
const SERVER_TIME = "2026-11-20T12:00:00Z";

const NEEDS_CONFIRMATION_ANSWER: FakeAnswer = {
  status: 401,
  body: { status: 401, data: { flows: [{ id: "reauthenticate" }] }, meta: { is_authenticated: true } },
};
const CONFIRMED_ANSWER: FakeAnswer = { status: 200, body: { status: 200, meta: { is_authenticated: true } } };

function emailListAnswer(addresses: { email: string; primary: boolean; verified: boolean }[]): FakeAnswer {
  return { status: 200, body: { status: 200, data: addresses } };
}

/** The answers every test needs: the player, and their email list. */
function accountAnswers(me: Me = sampleMe(), extraAnswers: FakeAnswers = {}): FakeAnswers {
  return {
    "GET /api/me": { status: 200, body: me },
    [`GET ${ALLAUTH}/account/email`]: emailListAnswer([{ email: me.email, primary: true, verified: true }]),
    ...extraAnswers,
  };
}

describe("AccountSettingsPage", () => {
  it("links back to the profile, where it opens from", async () => {
    fakeApi(accountAnswers());

    renderApp("/settings/account");

    expect(await screen.findByRole("link", { name: "Back to your profile" })).toHaveAttribute(
      "href",
      "/profile",
    );
  });

  it("changes the username and shows the new one", async () => {
    const sentRequests = fakeApi(
      accountAnswers(sampleMe({ username: "oinker" }), {
        "GET /api/me/username-check": {
          status: 200,
          body: { available: true, reason: null, message: "That name is free!" },
        },
        "PATCH /api/me/username": { status: 200, body: sampleMe({ username: "piggy_star" }) },
      }),
    );
    const { user } = renderApp("/settings/account");

    await user.type(await screen.findByLabelText("New username"), "piggy_star");
    await user.click(screen.getByRole("button", { name: "Change username" }));

    expect(await screen.findByText("Your new username is saved.")).toBeInTheDocument();
    expect(
      within(screen.getByRole("link", { name: "Your profile" })).getByText("piggy_star"),
    ).toBeInTheDocument();
    const usernameChange = sentRequests.find((request) => request.method === "PATCH");
    expect(usernameChange?.body).toEqual({ username: "piggy_star" });
  });

  it("shares a country, then stops sharing it", async () => {
    const sentRequests = fakeApi(
      accountAnswers(sampleMe({ country: "JP" }), {
        "PUT /api/me/country": (request) => {
          const body = request.body as { country: string };
          return { status: 200, body: sampleMe({ country: body.country }) };
        },
      }),
    );
    const { user } = renderApp("/settings/account");
    const countryField = await screen.findByLabelText("Country (optional)");
    expect(countryField).toHaveValue("JP");
    expect(screen.getByRole("button", { name: "Save country" })).toBeDisabled();

    await user.selectOptions(countryField, "Don't share my country");
    await user.click(screen.getByRole("button", { name: "Save country" }));

    expect(await screen.findByText("Your country choice is saved.")).toBeInTheDocument();
    const countryRequest = sentRequests.find((request) => request.path === "/api/me/country");
    expect(countryRequest?.body).toEqual({ country: "" });
    expect(screen.getByLabelText("Country (optional)")).toHaveValue("");
  });

  it("says when the username can change again", async () => {
    fakeApi(
      accountAnswers(
        sampleMe({ server_time: SERVER_TIME, username_change_available_at: "2026-12-05T12:00:00Z" }),
      ),
    );

    renderApp("/settings/account");

    expect(await screen.findByText(/You can change your username again on Dec 5, 2026/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Change username" })).not.toBeInTheDocument();
  });

  it("changes the password with the current one", async () => {
    const sentRequests = fakeApi(
      accountAnswers(sampleMe(), { [`POST ${ALLAUTH}/account/password/change`]: CONFIRMED_ANSWER }),
    );
    const { user } = renderApp("/settings/account");

    await user.type(await screen.findByLabelText("Current password"), "Old-Pass-2026!");
    await user.type(screen.getByLabelText("New password"), "New-Pass-2026!");
    await user.click(screen.getByRole("button", { name: "Change password" }));

    expect(await screen.findByText("Password changed! We emailed you to let you know.")).toBeInTheDocument();
    const passwordChange = sentRequests.find((request) => request.path.endsWith("/password/change"));
    expect(passwordChange?.body).toEqual({
      current_password: "Old-Pass-2026!",
      new_password: "New-Pass-2026!",
    });
  });

  it("shows Google players how they log in instead of a password form", async () => {
    fakeApi(accountAnswers(sampleMe({ has_password: false, login_providers: ["google"] })));

    renderApp("/settings/account");

    expect(await screen.findByText(/You log in with Google/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Current password")).not.toBeInTheDocument();
  });

  it("asks to confirm it's you before changing the email, then sends the same change", async () => {
    let emailChangeTries = 0;
    fakeApi(
      accountAnswers(sampleMe({ email: "oinker@example.com" }), {
        [`POST ${ALLAUTH}/account/email`]: () => {
          emailChangeTries += 1;
          if (emailChangeTries === 1) {
            return NEEDS_CONFIRMATION_ANSWER;
          }
          return emailListAnswer([
            { email: "oinker@example.com", primary: true, verified: true },
            { email: "new@example.com", primary: false, verified: false },
          ]);
        },
        [`POST ${ALLAUTH}/auth/reauthenticate`]: CONFIRMED_ANSWER,
      }),
    );
    const { user } = renderApp("/settings/account");

    await user.type(await screen.findByLabelText("New email"), "new@example.com");
    await user.click(screen.getByRole("button", { name: "Change email" }));
    await user.type(await screen.findByLabelText("Password"), "Oink-Test-2026!");
    await user.click(screen.getByRole("button", { name: "Confirm" }));

    expect(await screen.findByText(/Check your new inbox to confirm new@example.com/)).toBeInTheDocument();
    expect(emailChangeTries).toBe(2);
  });

  it("deletes the account after the username is typed, then says goodbye", async () => {
    // The server logs the browser out when it deletes the account.
    let isDeleted = false;
    const sentRequests = fakeApi(
      accountAnswers(sampleMe({ username: "oinker" }), {
        "GET /api/me": () =>
          isDeleted ? NOT_LOGGED_IN_ANSWER : { status: 200, body: sampleMe({ username: "oinker" }) },
        "POST /api/me/delete": () => {
          isDeleted = true;
          return { status: 200, body: { ok: true } };
        },
      }),
    );
    const { user, router } = renderApp("/settings/account");

    await user.click(await screen.findByRole("button", { name: "Delete my account" }));
    const dialog = screen.getByRole("dialog", { name: "Delete your account?" });
    const confirmButton = within(dialog).getByRole("button", { name: "Delete my account" });
    expect(confirmButton).toBeDisabled();
    await user.type(within(dialog).getByLabelText("Your username"), "oinker");
    await user.click(confirmButton);

    expect(await screen.findByText("Your piggy bank is closed. Bye for now.")).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    const deletion = sentRequests.find((request) => request.path === "/api/me/delete");
    expect(deletion?.body).toEqual({ confirm_username: "oinker" });
  });
});
