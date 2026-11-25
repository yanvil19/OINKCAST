import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { AdminUserDetail, AdminUserRow } from "../../api/adminUsers";
import { fakeApi, type FakeAnswers } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { sampleDesign, samplePage, sampleReadyAdmin } from "../../test/sampleData";

const ADMIN_ANSWER = { status: 200, body: sampleReadyAdmin() };

function sampleUserRow(overrides: Partial<AdminUserRow> = {}): AdminUserRow {
  return {
    id: 21,
    username: "sunny_lemon",
    email: "sunny@example.com",
    is_banned: false,
    is_admin: false,
    is_super_admin: false,
    is_deleted: false,
    joined_at: "2026-11-01T09:00:00Z",
    last_active_at: "2026-11-20T09:00:00Z",
    balance: 150,
    ...overrides,
  };
}

function sampleUserDetail(overrides: Partial<AdminUserDetail> = {}): AdminUserDetail {
  return {
    ...sampleUserRow(),
    avatar_url: null,
    frame_id: null,
    frame: null,
    email_verified: true,
    login_providers: [],
    has_two_factor: false,
    banned_reason: null,
    deleted_at: null,
    last_gift_at: null,
    is_new_account: false,
    owned_rooms: [{ id: 2, name: "Office league", visibility: "public", is_deleted: false }],
    room_count: 3,
    pick_count: 12,
    recent_ledger: [
      {
        id: 5,
        amount: 50,
        reason: "admin_adjust",
        balance_after: 150,
        prediction_id: null,
        admin: { id: 2, username: "test_admin", avatar_url: null },
        note: "Lost coins to a bug",
        created_at: "2026-11-19T09:00:00Z",
      },
    ],
    recent_admin_actions: [],
    ...overrides,
  };
}

/** The admin opens sunny_lemon's page (user 21). */
function userPageAnswers(extraAnswers: FakeAnswers = {}): FakeAnswers {
  return {
    "GET /api/me": ADMIN_ANSWER,
    "GET /api/admin/users/21": { status: 200, body: sampleUserDetail() },
    ...extraAnswers,
  };
}

describe("AdminUsersPage", () => {
  it("lists users and links to their pages", async () => {
    fakeApi({
      "GET /api/me": ADMIN_ANSWER,
      "GET /api/admin/users": { status: 200, body: samplePage([sampleUserRow()]) },
    });

    renderApp("/admin/users");

    expect(await screen.findByRole("link", { name: "sunny_lemon" })).toHaveAttribute(
      "href",
      "/admin/users/21",
    );
    expect(screen.getByText("sunny@example.com")).toBeInTheDocument();
    const adminMenu = screen.getByRole("navigation", { name: "Admin menu" });
    expect(within(adminMenu).getByRole("link", { name: "Users" })).toHaveAttribute("aria-current", "page");
  });

  it("shows one page of users, and which ones they are", async () => {
    const sentRequests = fakeApi({
      "GET /api/me": ADMIN_ANSWER,
      "GET /api/admin/users": (request) => {
        const page = Number(request.query.get("page"));
        const user = sampleUserRow({ id: page, username: `player_${page}` });
        return { status: 200, body: samplePage([user], { page, count: 1_312 }) };
      },
    });
    const { user } = renderApp("/admin/users");
    await screen.findByText("player_1");

    await user.click(screen.getByRole("button", { name: "Next page" }));

    expect(await screen.findByText("player_2")).toBeInTheDocument();
    expect(screen.queryByText("player_1")).not.toBeInTheDocument();
    expect(screen.getByText("Showing 21 to 21 of 1,312.")).toBeInTheDocument();
    const userRequests = sentRequests.filter((request) => request.path === "/api/admin/users");
    expect(userRequests.map((request) => request.query.get("page"))).toEqual(["1", "2"]);
  });

  it("opens the search, filter and page in the address", async () => {
    const sentRequests = fakeApi({
      "GET /api/me": ADMIN_ANSWER,
      "GET /api/admin/users": {
        status: 200,
        body: samplePage([sampleUserRow()], { page: 3, count: 60 }),
      },
    });

    renderApp("/admin/users?search=sunny&filter=banned&page=3");

    expect(await screen.findByText("Page 3 of 3")).toBeInTheDocument();
    expect(screen.getByLabelText("Search by username, email or id")).toHaveValue("sunny");
    const request = sentRequests.find((sentRequest) => sentRequest.path === "/api/admin/users");
    expect(request?.query.get("filter")).toBe("banned");
    expect(request?.query.get("page")).toBe("3");
  });

  it("searches and filters on the server", async () => {
    const sentRequests = fakeApi({
      "GET /api/me": ADMIN_ANSWER,
      "GET /api/admin/users": { status: 200, body: samplePage([sampleUserRow({ is_banned: true })]) },
    });
    const { user } = renderApp("/admin/users");

    await user.type(await screen.findByLabelText("Search by username, email or id"), "sunny");
    await user.click(screen.getByRole("button", { name: "Banned" }));

    await waitFor(() => {
      const lastSearch = sentRequests.filter((request) => request.path === "/api/admin/users").at(-1);
      expect(lastSearch?.query.get("search")).toBe("sunny");
      expect(lastSearch?.query.get("filter")).toBe("banned");
    });
  });
});

describe("AdminUserPage", () => {
  it("shows the user's facts, rooms and recent coins", async () => {
    fakeApi(userPageAnswers());

    renderApp("/admin/users/21");

    expect(await screen.findByRole("heading", { level: 1, name: "sunny_lemon" })).toBeInTheDocument();
    expect(screen.getByText("Email and password")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Office league" })).toHaveAttribute("href", "/rooms/2");
    expect(screen.getByText("By test_admin: Lost coins to a bug")).toBeInTheDocument();
  });

  it("bans only after a reason and the typed username", async () => {
    const sentRequests = fakeApi(
      userPageAnswers({
        "POST /api/admin/users/21/ban": {
          status: 200,
          body: sampleUserDetail({ is_banned: true, banned_reason: "Spam" }),
        },
      }),
    );
    const { user } = renderApp("/admin/users/21");

    await user.click(await screen.findByRole("button", { name: "Ban" }));
    const dialog = screen.getByRole("dialog", { name: "Ban sunny_lemon?" });
    await user.type(within(dialog).getByLabelText("Reason (saved in the audit log)"), "Spam");
    expect(within(dialog).getByRole("button", { name: "Ban" })).toBeDisabled();
    await user.type(within(dialog).getByLabelText("Type sunny_lemon to confirm"), "sunny_lemon");
    await user.click(within(dialog).getByRole("button", { name: "Ban" }));

    expect(await screen.findByText("sunny_lemon is banned and logged out everywhere.")).toBeInTheDocument();
    const banRequest = sentRequests.find((request) => request.path === "/api/admin/users/21/ban");
    expect(banRequest?.body).toEqual({ reason: "Spam" });
  });

  it("shows the balance after a coin adjustment before sending it", async () => {
    const sentRequests = fakeApi(
      userPageAnswers({
        "POST /api/admin/users/21/adjust-coins": {
          status: 200,
          body: { balance_before: 150, balance_after: 100 },
        },
      }),
    );
    const { user } = renderApp("/admin/users/21");

    await user.click(await screen.findByRole("button", { name: "Adjust coins" }));
    const dialog = screen.getByRole("dialog", { name: "Adjust sunny_lemon's coins" });
    await user.type(within(dialog).getByLabelText("Coins to add or remove"), "-50");
    expect(dialog).toHaveTextContent("Balance now: 150. After: 100");
    await user.type(within(dialog).getByLabelText("Reason (saved in the audit log)"), "Double reward bug");
    await user.type(within(dialog).getByLabelText("Type sunny_lemon to confirm"), "sunny_lemon");
    await user.click(within(dialog).getByRole("button", { name: "Adjust coins" }));

    expect(await screen.findByText("Coins changed from 150 to 100.")).toBeInTheDocument();
    const adjustment = sentRequests.find((request) => request.path === "/api/admin/users/21/adjust-coins");
    expect(adjustment?.body).toEqual({ amount: -50, reason: "Double reward bug" });
  });

  it("won't remove more coins than the player has", async () => {
    fakeApi(userPageAnswers());
    const { user } = renderApp("/admin/users/21");

    await user.click(await screen.findByRole("button", { name: "Adjust coins" }));
    const dialog = screen.getByRole("dialog", { name: "Adjust sunny_lemon's coins" });
    await user.type(within(dialog).getByLabelText("Coins to add or remove"), "-200");
    await user.type(within(dialog).getByLabelText("Reason (saved in the audit log)"), "Bug");
    await user.type(within(dialog).getByLabelText("Type sunny_lemon to confirm"), "sunny_lemon");

    expect(dialog).toHaveTextContent("They only have 150 coins.");
    expect(within(dialog).getByRole("button", { name: "Adjust coins" })).toBeDisabled();
  });

  it("asks the admin to confirm it's you before deleting an account, then deletes it", async () => {
    let deleteTries = 0;
    const sentRequests = fakeApi(
      userPageAnswers({
        "POST /api/admin/users/21/delete": () => {
          deleteTries += 1;
          if (deleteTries === 1) {
            return {
              status: 403,
              body: { code: "reauthentication_required", message: "For safety, please log in again first." },
            };
          }
          return { status: 200, body: { ok: true } };
        },
        "POST /_allauth/browser/v1/auth/reauthenticate": {
          status: 200,
          body: { status: 200, meta: { is_authenticated: true } },
        },
      }),
    );
    const { user } = renderApp("/admin/users/21");

    await user.click(await screen.findByRole("button", { name: "Delete account" }));
    const dialog = screen.getByRole("dialog", { name: "Delete sunny_lemon's account?" });
    await user.type(within(dialog).getByLabelText("Reason (saved in the audit log)"), "Asked by email");
    await user.type(within(dialog).getByLabelText("Type sunny_lemon to confirm"), "sunny_lemon");
    await user.click(within(dialog).getByRole("button", { name: "Delete account" }));
    await user.type(await screen.findByLabelText("Password"), "Oink-Test-2026!");
    await user.click(screen.getByRole("button", { name: "Confirm" }));

    expect(await screen.findByText("The account is deleted.")).toBeInTheDocument();
    const deleteRequests = sentRequests.filter((request) => request.path === "/api/admin/users/21/delete");
    expect(deleteRequests.map((request) => request.body)).toEqual([
      { reason: "Asked by email" },
      { reason: "Asked by email" },
    ]);
  });

  it("rejects the player's frame, which brings the default one back", async () => {
    let user = sampleUserDetail({ frame_id: 12, frame: sampleDesign() });
    const sentRequests = fakeApi(
      userPageAnswers({
        "GET /api/admin/users/21": () => ({ status: 200, body: user }),
        "POST /api/admin/frames/12/reject": () => {
          user = sampleUserDetail({ frame_id: 12, frame: null });
          return { status: 200, body: { ok: true } };
        },
      }),
    );
    const { user: admin } = renderApp("/admin/users/21");

    await admin.click(await screen.findByRole("button", { name: "Reject frame" }));

    expect(await screen.findByText("This player has the default frame.")).toBeInTheDocument();
    expect(screen.getByText(/their new frames wait for an admin/)).toBeInTheDocument();
    const rejection = sentRequests.find((request) => request.path === "/api/admin/frames/12/reject");
    expect(rejection?.body).toEqual({ pixels: sampleDesign().pixels });
  });

  it("has no actions for other admins", async () => {
    fakeApi(
      userPageAnswers({
        "GET /api/admin/users/21": { status: 200, body: sampleUserDetail({ is_admin: true }) },
      }),
    );

    renderApp("/admin/users/21");

    expect(
      await screen.findByText("Admins can't use these actions on other admins or the Super Admin."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ban" })).not.toBeInTheDocument();
  });

  it("says when the user doesn't exist", async () => {
    fakeApi(
      userPageAnswers({
        "GET /api/admin/users/21": {
          status: 404,
          body: { code: "user_not_found", message: "We couldn't find that user." },
        },
      }),
    );

    renderApp("/admin/users/21");

    expect(await screen.findByRole("heading", { name: "User not found" })).toBeInTheDocument();
  });
});
