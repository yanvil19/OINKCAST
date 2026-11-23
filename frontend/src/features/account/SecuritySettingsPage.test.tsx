import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { Me } from "../../api/me";
import { fakeApi, type FakeAnswer, type SentRequest } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { sampleMe } from "../../test/sampleData";

const ALLAUTH = "/_allauth/browser/v1";
const CONFIRM_WITH_PASSWORD_REQUEST = `POST ${ALLAUTH}/auth/reauthenticate`;
const TOTP_PATH = `${ALLAUTH}/account/authenticators/totp`;
const RECOVERY_CODES_PATH = `${ALLAUTH}/account/authenticators/recovery-codes`;
const AUTHENTICATORS_REQUEST = `GET ${ALLAUTH}/account/authenticators`;

const SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
const RECOVERY_CODES = ["11111111", "22222222", "33333333", "44444444"];

/** allauth's answer to a change made too long after "confirm it's you". */
const CONFIRM_FIRST_ANSWER: FakeAnswer = {
  status: 401,
  body: { status: 401, data: { flows: [{ id: "reauthenticate" }] }, meta: { is_authenticated: true } },
};
const CONFIRMED_ANSWER: FakeAnswer = { status: 200, body: { status: 200, meta: { is_authenticated: true } } };

/** allauth's answer to "show my authenticator app" before 2FA is set up: a new secret. */
const NEW_SECRET_ANSWER: FakeAnswer = {
  status: 404,
  body: {
    status: 404,
    meta: { secret: SECRET, totp_url: `otpauth://totp/admin%40example.com?secret=${SECRET}&issuer=Oinkcast` },
  },
};
const RECOVERY_CODES_ANSWER: FakeAnswer = {
  status: 200,
  body: { status: 200, data: { type: "recovery_codes", unused_codes: RECOVERY_CODES } },
};
const AUTHENTICATORS_ANSWER: FakeAnswer = {
  status: 200,
  body: {
    status: 200,
    data: [{ type: "totp" }, { type: "recovery_codes", unused_code_count: 7, total_code_count: 10 }],
  },
};

function sampleAdmin(overrides: Partial<Me> = {}): Me {
  return sampleMe({ username: "test_admin", email: "admin@example.com", is_admin: true, ...overrides });
}

function findRequest(sentRequests: SentRequest[], method: string, path: string): SentRequest[] {
  return sentRequests.filter((request) => request.method === method && request.path === path);
}

async function confirmWithPassword(user: UserEvent) {
  await user.type(await screen.findByLabelText("Password"), "Oink-Test-2026!");
  await user.click(screen.getByRole("button", { name: "Confirm" }));
}

async function typeFirstCode(user: UserEvent) {
  await user.type(await screen.findByLabelText("Code from the app"), "123456");
  await user.click(screen.getByRole("button", { name: "Turn on 2FA" }));
}

describe("SecuritySettingsPage", () => {
  it("sets up 2FA: confirm it's you, scan the QR code, type the first code, then save the recovery codes", async () => {
    let hasTwoFactor = false;
    const sentRequests = fakeApi({
      "GET /api/me": () => ({ status: 200, body: sampleAdmin({ has_two_factor: hasTwoFactor }) }),
      [CONFIRM_WITH_PASSWORD_REQUEST]: CONFIRMED_ANSWER,
      [`GET ${TOTP_PATH}`]: NEW_SECRET_ANSWER,
      [`POST ${TOTP_PATH}`]: () => {
        hasTwoFactor = true;
        return { status: 200, body: { status: 200, data: { type: "totp" } } };
      },
      [`GET ${RECOVERY_CODES_PATH}`]: RECOVERY_CODES_ANSWER,
      [AUTHENTICATORS_REQUEST]: AUTHENTICATORS_ANSWER,
    });
    const { user } = renderApp("/settings/security");

    await user.click(await screen.findByRole("button", { name: "Set up 2FA" }));
    await confirmWithPassword(user);

    // The QR code, and the same secret to type by hand, in groups of 4.
    expect(await screen.findByText("JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP")).toBeInTheDocument();
    expect(screen.getByRole("main").querySelector('svg[shape-rendering="crispEdges"]')).not.toBeNull();
    await typeFirstCode(user);

    expect(await screen.findByRole("heading", { name: "Save your recovery codes" })).toBeInTheDocument();
    for (const code of RECOVERY_CODES) {
      expect(screen.getByText(code)).toBeInTheDocument();
    }
    expect(findRequest(sentRequests, "POST", `${ALLAUTH}/auth/reauthenticate`)[0]?.body).toEqual({
      password: "Oink-Test-2026!",
    });
    expect(findRequest(sentRequests, "POST", TOTP_PATH)[0]?.body).toEqual({ code: "123456" });

    await user.click(screen.getByRole("button", { name: "I saved them" }));

    expect(await screen.findByRole("heading", { name: "2FA is on" })).toBeInTheDocument();
    expect(await screen.findByText(/7 of 10 left/)).toBeInTheDocument();
  });

  it("links back to the account settings", async () => {
    fakeApi({
      "GET /api/me": { status: 200, body: sampleAdmin({ has_two_factor: true }) },
      [AUTHENTICATORS_REQUEST]: AUTHENTICATORS_ANSWER,
    });

    renderApp("/settings/security");

    expect(await screen.findByRole("link", { name: "Back to account settings" })).toHaveAttribute(
      "href",
      "/settings/account",
    );
  });

  it("has no back link while new recovery codes are on screen, so they get saved first", async () => {
    let hasTwoFactor = false;
    fakeApi({
      "GET /api/me": () => ({ status: 200, body: sampleAdmin({ has_two_factor: hasTwoFactor }) }),
      [CONFIRM_WITH_PASSWORD_REQUEST]: CONFIRMED_ANSWER,
      [`GET ${TOTP_PATH}`]: NEW_SECRET_ANSWER,
      [`POST ${TOTP_PATH}`]: () => {
        hasTwoFactor = true;
        return { status: 200, body: { status: 200, data: { type: "totp" } } };
      },
      [`GET ${RECOVERY_CODES_PATH}`]: RECOVERY_CODES_ANSWER,
    });
    const { user } = renderApp("/settings/security");
    await user.click(await screen.findByRole("button", { name: "Set up 2FA" }));
    await confirmWithPassword(user);

    await typeFirstCode(user);

    expect(await screen.findByRole("heading", { name: "Save your recovery codes" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Back to account settings" })).not.toBeInTheDocument();
  });

  it("copies the recovery codes, one per line", async () => {
    fakeApi({
      "GET /api/me": { status: 200, body: sampleAdmin({ has_two_factor: true }) },
      [AUTHENTICATORS_REQUEST]: AUTHENTICATORS_ANSWER,
      [`GET ${RECOVERY_CODES_PATH}`]: RECOVERY_CODES_ANSWER,
    });
    const { user } = renderApp("/settings/security");
    await user.click(await screen.findByRole("button", { name: "Show codes" }));

    await user.click(await screen.findByRole("button", { name: "Copy codes" }));

    expect(screen.getByRole("button", { name: "Copied!" })).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(RECOVERY_CODES.join("\n"));
  });

  it("asks to confirm it's you again when the setup took too long, then uses the same code", async () => {
    let turnOnTries = 0;
    const sentRequests = fakeApi({
      "GET /api/me": () => ({ status: 200, body: sampleAdmin({ has_two_factor: turnOnTries > 1 }) }),
      [CONFIRM_WITH_PASSWORD_REQUEST]: CONFIRMED_ANSWER,
      [`GET ${TOTP_PATH}`]: NEW_SECRET_ANSWER,
      [`POST ${TOTP_PATH}`]: () => {
        turnOnTries += 1;
        if (turnOnTries === 1) {
          return CONFIRM_FIRST_ANSWER;
        }
        return { status: 200, body: { status: 200, data: { type: "totp" } } };
      },
      [`GET ${RECOVERY_CODES_PATH}`]: RECOVERY_CODES_ANSWER,
    });
    const { user } = renderApp("/settings/security");
    await user.click(await screen.findByRole("button", { name: "Set up 2FA" }));
    await confirmWithPassword(user);

    await typeFirstCode(user);
    await confirmWithPassword(user);

    expect(await screen.findByRole("heading", { name: "Save your recovery codes" })).toBeInTheDocument();
    const turnOnRequests = findRequest(sentRequests, "POST", TOTP_PATH);
    expect(turnOnRequests.map((request) => request.body)).toEqual([{ code: "123456" }, { code: "123456" }]);
  });

  it("says when the password to confirm it's you is wrong", async () => {
    fakeApi({
      "GET /api/me": { status: 200, body: sampleAdmin() },
      [CONFIRM_WITH_PASSWORD_REQUEST]: {
        status: 400,
        body: {
          status: 400,
          errors: [{ code: "incorrect_password", message: "Incorrect password.", param: "password" }],
        },
      },
    });
    const { user } = renderApp("/settings/security");
    await user.click(await screen.findByRole("button", { name: "Set up 2FA" }));

    await confirmWithPassword(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("That password isn't right. Try again.");
  });

  it("emails a code to confirm it's you when the account has no password", async () => {
    // Google and Discord accounts have no password.
    const sentRequests = fakeApi({
      "GET /api/me": { status: 200, body: sampleAdmin({ has_password: false, login_providers: ["google"] }) },
      [`POST ${ALLAUTH}/auth/reauthenticate/code/request`]: CONFIRMED_ANSWER,
      [`POST ${ALLAUTH}/auth/reauthenticate/code/confirm`]: CONFIRMED_ANSWER,
      [`GET ${TOTP_PATH}`]: NEW_SECRET_ANSWER,
    });
    const { user } = renderApp("/settings/security");
    await user.click(await screen.findByRole("button", { name: "Set up 2FA" }));

    await user.click(await screen.findByRole("button", { name: "Email me a code" }));
    await user.type(await screen.findByLabelText("Code from the email"), "ABC123");
    await user.click(screen.getByRole("button", { name: "Confirm" }));

    expect(await screen.findByText("JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP")).toBeInTheDocument();
    expect(findRequest(sentRequests, "POST", `${ALLAUTH}/auth/reauthenticate/code/request`)[0]?.body).toEqual(
      {
        email: "admin@example.com",
      },
    );
    expect(findRequest(sentRequests, "POST", `${ALLAUTH}/auth/reauthenticate/code/confirm`)[0]?.body).toEqual(
      {
        code: "ABC123",
      },
    );
  });

  it("makes new recovery codes after confirming it's you", async () => {
    let hasConfirmed = false;
    fakeApi({
      "GET /api/me": { status: 200, body: sampleAdmin({ has_two_factor: true }) },
      [AUTHENTICATORS_REQUEST]: AUTHENTICATORS_ANSWER,
      [CONFIRM_WITH_PASSWORD_REQUEST]: () => {
        hasConfirmed = true;
        return CONFIRMED_ANSWER;
      },
      [`POST ${RECOVERY_CODES_PATH}`]: () => (hasConfirmed ? RECOVERY_CODES_ANSWER : CONFIRM_FIRST_ANSWER),
    });
    const { user } = renderApp("/settings/security");

    await user.click(await screen.findByRole("button", { name: "Make new codes" }));
    expect(await screen.findByRole("heading", { name: "Confirm it's you" })).toBeInTheDocument();
    await confirmWithPassword(user);

    expect(await screen.findByRole("heading", { name: "Save your recovery codes" })).toBeInTheDocument();
    expect(screen.getByText(RECOVERY_CODES[0] ?? "")).toBeInTheDocument();
  });

  it("turns 2FA off after a warning", async () => {
    let hasTwoFactor = true;
    fakeApi({
      "GET /api/me": () => ({ status: 200, body: sampleAdmin({ has_two_factor: hasTwoFactor }) }),
      [AUTHENTICATORS_REQUEST]: AUTHENTICATORS_ANSWER,
      [`DELETE ${TOTP_PATH}`]: () => {
        hasTwoFactor = false;
        return { status: 200, body: { status: 200 } };
      },
    });
    const { user } = renderApp("/settings/security");

    await user.click(await screen.findByRole("button", { name: "Turn off 2FA" }));
    const warning = within(await screen.findByRole("main"));
    expect(warning.getByRole("heading", { name: "Turn off 2FA?" })).toBeInTheDocument();
    await user.click(warning.getByRole("button", { name: "Turn off 2FA" }));

    expect(await screen.findByRole("heading", { name: "Set up 2FA" })).toBeInTheDocument();
  });

  it("shows players the not-found page", async () => {
    fakeApi({ "GET /api/me": { status: 200, body: sampleMe({ is_admin: false }) } });

    renderApp("/settings/security");

    expect(await screen.findByRole("heading", { name: "Oink? Page not found" })).toBeInTheDocument();
  });

  it("sends visitors to the login page", async () => {
    fakeApi();

    const { router } = renderApp("/settings/security");

    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
  });
});
