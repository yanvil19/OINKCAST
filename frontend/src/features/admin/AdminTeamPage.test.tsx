import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { AdminTeamMember } from "../../api/adminTeam";
import type { AdminUserRow } from "../../api/adminUsers";
import { fakeApi, type FakeAnswers } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { samplePage, sampleReadyAdmin, sampleReadySuperAdmin } from "../../test/sampleData";

const SUPER_ADMIN: AdminTeamMember = {
  id: 1,
  username: "test_superadmin",
  email: "superadmin@example.com",
  is_super_admin: true,
  has_two_factor: true,
};

const TEST_ADMIN: AdminTeamMember = {
  id: 2,
  username: "test_admin",
  email: "admin@example.com",
  is_super_admin: false,
  has_two_factor: false,
};

const SUNNY_ROW: AdminUserRow = {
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
};

const SUNNY_AS_ADMIN: AdminTeamMember = {
  id: 21,
  username: "sunny_lemon",
  email: "sunny@example.com",
  is_super_admin: false,
  has_two_factor: false,
};

const REAUTHENTICATION_REQUIRED_ANSWER = {
  status: 403,
  body: { code: "reauthentication_required", message: "For safety, please log in again first." },
};

/** The Super Admin opens /admin/admins: test_superadmin and test_admin are the admins. */
function adminTeamAnswers(extraAnswers: FakeAnswers = {}): FakeAnswers {
  return {
    "GET /api/me": { status: 200, body: sampleReadySuperAdmin() },
    "GET /api/admin/admins": { status: 200, body: samplePage([SUPER_ADMIN, TEST_ADMIN]) },
    "GET /api/admin/users": { status: 200, body: samplePage([SUNNY_ROW]) },
    ...extraAnswers,
  };
}

describe("AdminTeamPage", () => {
  it("lists the admins with their 2FA, and the Super Admin can't be removed", async () => {
    fakeApi(adminTeamAnswers());

    renderApp("/admin/admins");

    const table = await screen.findByRole("table");
    const superAdminRow = within(table).getByRole("row", { name: /test_superadmin/ });
    const adminRow = within(table).getByRole("row", { name: /test_admin/ });
    expect(within(superAdminRow).getByText("On")).toBeInTheDocument();
    expect(within(superAdminRow).queryByRole("button")).not.toBeInTheDocument();
    expect(within(adminRow).getByText("Off, can't open the admin area yet")).toBeInTheDocument();
    expect(within(adminRow).getByRole("button", { name: "Remove test_admin as admin" })).toBeInTheDocument();
  });

  it("removes an admin after the Super Admin confirms", async () => {
    const sentRequests = fakeApi(
      adminTeamAnswers({ "DELETE /api/admin/admins/2": { status: 200, body: TEST_ADMIN } }),
    );
    const { user } = renderApp("/admin/admins");

    await user.click(await screen.findByRole("button", { name: "Remove test_admin as admin" }));
    const dialog = screen.getByRole("dialog", { name: "Remove test_admin as admin?" });
    await user.click(within(dialog).getByRole("button", { name: "Remove admin" }));

    expect(await screen.findByText("test_admin isn't an admin anymore.")).toBeInTheDocument();
    const removeRequests = sentRequests.filter((request) => request.method === "DELETE");
    expect(removeRequests.map((request) => request.path)).toEqual(["/api/admin/admins/2"]);
  });

  it("finds a player and makes them an admin", async () => {
    const sentRequests = fakeApi(
      adminTeamAnswers({ "POST /api/admin/admins/21": { status: 200, body: SUNNY_AS_ADMIN } }),
    );
    const { user } = renderApp("/admin/admins");

    await user.type(await screen.findByLabelText("Find a player by username, email or id"), "sunny");
    await user.click(await screen.findByRole("button", { name: "Make sunny_lemon an admin" }));
    const dialog = screen.getByRole("dialog", { name: "Make sunny_lemon an admin?" });
    await user.click(within(dialog).getByRole("button", { name: "Make admin" }));

    expect(
      await screen.findByText("sunny_lemon is an Oinkcast Admin now. They need 2FA to open the admin area."),
    ).toBeInTheDocument();
    const searchRequest = sentRequests.find((request) => request.path === "/api/admin/users");
    expect(searchRequest?.query.get("search")).toBe("sunny");
    expect(
      sentRequests.some((request) => request.method === "POST" && request.path === "/api/admin/admins/21"),
    ).toBe(true);
  });

  it("offers no button for players who can't become admins", async () => {
    fakeApi(
      adminTeamAnswers({
        "GET /api/admin/users": { status: 200, body: samplePage([{ ...SUNNY_ROW, is_banned: true }]) },
      }),
    );
    const { user } = renderApp("/admin/admins");

    await user.type(await screen.findByLabelText("Find a player by username, email or id"), "sunny");

    const results = await screen.findByRole("list", { name: "Players found" });
    expect(within(results).getByText("sunny_lemon")).toBeInTheDocument();
    expect(within(results).queryByRole("button")).not.toBeInTheDocument();
  });

  it("asks the Super Admin to confirm it's you, then makes the same change", async () => {
    let addTries = 0;
    const sentRequests = fakeApi(
      adminTeamAnswers({
        "POST /api/admin/admins/21": () => {
          addTries += 1;
          if (addTries === 1) {
            return REAUTHENTICATION_REQUIRED_ANSWER;
          }
          return { status: 200, body: SUNNY_AS_ADMIN };
        },
        "POST /_allauth/browser/v1/auth/reauthenticate": {
          status: 200,
          body: { status: 200, meta: { is_authenticated: true } },
        },
      }),
    );
    const { user } = renderApp("/admin/admins");

    await user.type(await screen.findByLabelText("Find a player by username, email or id"), "sunny");
    await user.click(await screen.findByRole("button", { name: "Make sunny_lemon an admin" }));
    await user.click(screen.getByRole("button", { name: "Make admin" }));
    await user.type(await screen.findByLabelText("Password"), "Oink-Test-2026!");
    await user.click(screen.getByRole("button", { name: "Confirm" }));

    expect(
      await screen.findByText("sunny_lemon is an Oinkcast Admin now. They need 2FA to open the admin area."),
    ).toBeInTheDocument();
    const addRequests = sentRequests.filter((request) => request.path === "/api/admin/admins/21");
    expect(addRequests).toHaveLength(2);
  });

  it("is only in the Super Admin's menu", async () => {
    fakeApi(adminTeamAnswers());

    renderApp("/admin/admins");

    const adminMenu = await screen.findByRole("navigation", { name: "Admin menu" });
    expect(within(adminMenu).getByRole("link", { name: "Admins" })).toHaveAttribute("aria-current", "page");
  });

  it("tells an Oinkcast Admin that only the Super Admin manages admins", async () => {
    fakeApi(adminTeamAnswers({ "GET /api/me": { status: 200, body: sampleReadyAdmin() } }));

    renderApp("/admin/admins");

    expect(await screen.findByText("Only the Super Admin can add or remove admins.")).toBeInTheDocument();
    const adminMenu = screen.getByRole("navigation", { name: "Admin menu" });
    expect(within(adminMenu).queryByRole("link", { name: "Admins" })).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
