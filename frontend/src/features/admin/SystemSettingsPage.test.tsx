import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { AdminSettings } from "../../api/adminSettings";
import { fakeApi, type FakeAnswer, type SentRequest } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { sampleReadyAdmin, sampleReadySuperAdmin } from "../../test/sampleData";

const SETTINGS_PATH = "/api/admin/settings";
const SUPER_ADMIN_ANSWER: FakeAnswer = { status: 200, body: sampleReadySuperAdmin() };

/** GET /api/admin/settings with the default values, as the local backend answers it. */
function sampleAdminSettings(overrides: Partial<AdminSettings> = {}): AdminSettings {
  return {
    values: {
      daily_gift_coins: 50,
      welcome_coins: 100,
      max_coins_per_pick: 1000,
      new_account_days: 3,
      new_account_max_coins_per_pick: 50,
      max_owned_rooms: 3,
      free_room_member_limit: 30,
      prediction_timer_min_seconds: 30,
      prediction_timer_max_seconds: 604800,
      overdue_refund_days: 7,
      ai_helper_daily_limit: 5,
      minimum_age: 18,
      ai_features_enabled: true,
      registration_open: true,
      maintenance_mode: false,
      maintenance_message: "",
    },
    ranges: {
      daily_gift_coins: [1, 1000],
      welcome_coins: [0, 10000],
      max_coins_per_pick: [1, 1000000],
      new_account_days: [0, 90],
      new_account_max_coins_per_pick: [1, 1000000],
      max_owned_rooms: [1, 20],
      free_room_member_limit: [2, 30],
      prediction_timer_min_seconds: [10, 3600],
      prediction_timer_max_seconds: [60, 2592000],
      overdue_refund_days: [1, 90],
      ai_helper_daily_limit: [0, 100],
      minimum_age: [13, 21],
    },
    maintenance_message_max_length: 200,
    updated_at: "2026-11-21T05:50:00Z",
    updated_by: null,
    ...overrides,
  };
}

/** The settings after saving a new daily gift. */
function savedSettingsAnswer(dailyGiftCoins: number): FakeAnswer {
  const settings = sampleAdminSettings();
  return {
    status: 200,
    body: {
      ...settings,
      values: { ...settings.values, daily_gift_coins: dailyGiftCoins },
      updated_by: { id: 1, username: "test_superadmin", avatar_url: null },
    },
  };
}

function findPatchRequests(sentRequests: SentRequest[]): SentRequest[] {
  return sentRequests.filter((request) => request.method === "PATCH" && request.path === SETTINGS_PATH);
}

async function replaceValue(user: UserEvent, label: string, newValue: string) {
  const field = await screen.findByLabelText(label);
  await user.clear(field);
  await user.type(field, newValue);
}

describe("SystemSettingsPage", () => {
  it("lets the Super Admin check a change, then save it", async () => {
    const sentRequests = fakeApi({
      "GET /api/me": SUPER_ADMIN_ANSWER,
      [`GET ${SETTINGS_PATH}`]: { status: 200, body: sampleAdminSettings() },
      [`PATCH ${SETTINGS_PATH}`]: savedSettingsAnswer(80),
    });
    const { user } = renderApp("/admin/settings");
    await replaceValue(user, "Daily gift", "80");

    await user.click(screen.getByRole("button", { name: "Review changes" }));
    const dailyGiftRow = screen.getByRole("row", { name: /Daily gift/ });
    expect(within(dailyGiftRow).getByText("50 coins")).toBeInTheDocument();
    expect(within(dailyGiftRow).getByText("80 coins")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(
      await screen.findByText("Settings saved. They apply to new actions from now on."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Daily gift")).toHaveValue(80);
    expect(findPatchRequests(sentRequests).map((request) => request.body)).toEqual([
      { daily_gift_coins: 80 },
    ]);
  });

  it("asks the Super Admin to confirm it's you when the last login was too long ago, then saves the same changes", async () => {
    let saveTries = 0;
    const sentRequests = fakeApi({
      "GET /api/me": SUPER_ADMIN_ANSWER,
      [`GET ${SETTINGS_PATH}`]: { status: 200, body: sampleAdminSettings() },
      [`PATCH ${SETTINGS_PATH}`]: () => {
        saveTries += 1;
        if (saveTries === 1) {
          return {
            status: 403,
            body: {
              code: "reauthentication_required",
              message: "For safety, please log in again first.",
              details: {},
            },
          };
        }
        return savedSettingsAnswer(80);
      },
      "POST /_allauth/browser/v1/auth/reauthenticate": {
        status: 200,
        body: { status: 200, meta: { is_authenticated: true } },
      },
    });
    const { user } = renderApp("/admin/settings");
    await replaceValue(user, "Daily gift", "80");
    await user.click(screen.getByRole("button", { name: "Review changes" }));
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await user.type(await screen.findByLabelText("Password"), "Oink-Test-2026!");
    await user.click(screen.getByRole("button", { name: "Confirm" }));

    expect(
      await screen.findByText("Settings saved. They apply to new actions from now on."),
    ).toBeInTheDocument();
    expect(findPatchRequests(sentRequests).map((request) => request.body)).toEqual([
      { daily_gift_coins: 80 },
      { daily_gift_coins: 80 },
    ]);
  });

  it("explains what's wrong before saving when a number is out of range", async () => {
    const sentRequests = fakeApi({
      "GET /api/me": SUPER_ADMIN_ANSWER,
      [`GET ${SETTINGS_PATH}`]: { status: 200, body: sampleAdminSettings() },
    });
    const { user } = renderApp("/admin/settings");
    await replaceValue(user, "Daily gift", "5000");

    await user.click(screen.getByRole("button", { name: "Review changes" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Daily gift must be a whole number from 1 to 1,000.",
    );
    expect(findPatchRequests(sentRequests)).toEqual([]);
  });

  it("shows the server's message when two settings don't fit together", async () => {
    fakeApi({
      "GET /api/me": SUPER_ADMIN_ANSWER,
      [`GET ${SETTINGS_PATH}`]: { status: 200, body: sampleAdminSettings() },
      [`PATCH ${SETTINGS_PATH}`]: {
        status: 400,
        body: {
          code: "invalid_setting",
          message: "The longest timer must be longer than the shortest timer.",
          details: { field: "prediction_timer_max_seconds" },
        },
      },
    });
    const { user } = renderApp("/admin/settings");
    await replaceValue(user, "Shortest timer (seconds)", "3600");
    await replaceValue(user, "Longest timer (seconds)", "3600");
    await user.click(screen.getByRole("button", { name: "Review changes" }));

    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The longest timer must be longer than the shortest timer.",
    );
  });

  it("says so when no setting changed", async () => {
    fakeApi({
      "GET /api/me": SUPER_ADMIN_ANSWER,
      [`GET ${SETTINGS_PATH}`]: { status: 200, body: sampleAdminSettings() },
    });
    const { user } = renderApp("/admin/settings");

    await user.click(await screen.findByRole("button", { name: "Review changes" }));

    expect(screen.getByText("You haven't changed any settings yet.")).toBeInTheDocument();
  });

  it("explains what happens while AI is off", async () => {
    fakeApi({
      "GET /api/me": SUPER_ADMIN_ANSWER,
      [`GET ${SETTINGS_PATH}`]: { status: 200, body: sampleAdminSettings() },
    });
    const { user } = renderApp("/admin/settings");

    await user.click(await screen.findByRole("checkbox", { name: "AI features on" }));

    expect(
      screen.getByText(
        "While AI is off, new coin designs wait for review and public text goes to the review queue.",
      ),
    ).toBeInTheDocument();
  });

  it("describes timers typed in seconds in minutes, hours or days", async () => {
    fakeApi({
      "GET /api/me": SUPER_ADMIN_ANSWER,
      [`GET ${SETTINGS_PATH}`]: { status: 200, body: sampleAdminSettings() },
    });
    const { user } = renderApp("/admin/settings");

    await replaceValue(user, "Shortest timer (seconds)", "5400");

    expect(screen.getByLabelText("Shortest timer (seconds)")).toHaveAccessibleDescription(
      /That's 90 minutes\./,
    );
    expect(screen.getByLabelText("Longest timer (seconds)")).toHaveAccessibleDescription(/That's 7 days\./);
  });

  it("says who changed the settings last", async () => {
    fakeApi({
      "GET /api/me": SUPER_ADMIN_ANSWER,
      [`GET ${SETTINGS_PATH}`]: {
        status: 200,
        body: sampleAdminSettings({ updated_by: { id: 1, username: "test_superadmin", avatar_url: null } }),
      },
    });

    renderApp("/admin/settings");

    expect(await screen.findByText(/^Last changed by test_superadmin on /)).toBeInTheDocument();
  });

  it("shows Oinkcast Admins the settings without a way to change them", async () => {
    fakeApi({
      "GET /api/me": { status: 200, body: sampleReadyAdmin() },
      [`GET ${SETTINGS_PATH}`]: { status: 200, body: sampleAdminSettings() },
    });

    renderApp("/admin/settings");

    expect(await screen.findByText("Only the Super Admin can change these settings.")).toBeInTheDocument();
    expect(screen.getByText("1,000 coins")).toBeInTheDocument();
    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Review changes" })).not.toBeInTheDocument();
  });

  it("asks an admin without a 2FA session for a code before showing the settings", async () => {
    fakeApi({ "GET /api/me": { status: 200, body: sampleReadyAdmin({ admin_session_ready: false }) } });

    renderApp("/admin/settings");

    expect(await screen.findByRole("button", { name: "Open the admin area" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "System settings" })).not.toBeInTheDocument();
  });
});
