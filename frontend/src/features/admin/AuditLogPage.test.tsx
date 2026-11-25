import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { AuditLogEntry } from "../../api/adminUsers";
import { fakeApi } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { samplePage, sampleReadyAdmin } from "../../test/sampleData";

const TEST_ADMIN = { id: 2, username: "test_admin", avatar_url: null };
const SUNNY = { id: 10, username: "sunny_lemon", avatar_url: null };

const coinAdjustment: AuditLogEntry = {
  id: 1,
  admin: TEST_ADMIN,
  action: "adjust_coins",
  target_user: SUNNY,
  target_room: null,
  target_prediction_id: null,
  details: { amount: 50, balance_before: 150, balance_after: 200 },
  reason: "Lost coins to a bug",
  created_at: "2026-11-22T06:00:00Z",
};

const settingsChange: AuditLogEntry = {
  id: 2,
  admin: { id: 1, username: "test_superadmin", avatar_url: null },
  action: "update_settings",
  target_user: null,
  target_room: null,
  target_prediction_id: null,
  details: { daily_gift_coins: { old: 50, new: 80 }, ai_features_enabled: { old: true, new: false } },
  reason: "",
  created_at: "2026-11-21T06:00:00Z",
};

function auditLogAnswers() {
  return {
    "GET /api/me": { status: 200, body: sampleReadyAdmin() },
    "GET /api/admin/audit-log": { status: 200, body: samplePage([coinAdjustment, settingsChange]) },
    "GET /api/admin/audit-log/actions": { status: 200, body: ["adjust_coins", "update_settings"] },
  };
}

function lastAuditLogRequest(sentRequests: ReturnType<typeof fakeApi>) {
  return sentRequests.filter((request) => request.path === "/api/admin/audit-log").at(-1);
}

describe("AuditLogPage", () => {
  it("lists admin actions with what changed", async () => {
    fakeApi(auditLogAnswers());

    renderApp("/admin/audit-log");

    const table = await screen.findByRole("table");
    expect(within(table).getByText("Adjusted coins")).toBeInTheDocument();
    expect(within(table).getByText("+50 coins (150 to 200)")).toBeInTheDocument();
    expect(within(table).getByText("Daily gift: 50 to 80")).toBeInTheDocument();
    expect(within(table).getByText("AI features on: On to Off")).toBeInTheDocument();
    expect(within(table).getByText("Lost coins to a bug")).toBeInTheDocument();
  });

  it("filters by action and dates on the server", async () => {
    const sentRequests = fakeApi(auditLogAnswers());
    const { user } = renderApp("/admin/audit-log");

    await screen.findByRole("table");
    await user.selectOptions(screen.getByLabelText("Action"), "Adjusted coins");
    await user.type(screen.getByLabelText("From"), "2026-11-01");

    await waitFor(() => {
      const request = lastAuditLogRequest(sentRequests);
      expect(request?.query.get("action")).toBe("adjust_coins");
      expect(request?.query.get("from")).toBe("2026-11-01");
    });
  });

  it("shows only one admin's actions after picking their name, until the filter is removed", async () => {
    const sentRequests = fakeApi(auditLogAnswers());
    const { user } = renderApp("/admin/audit-log");

    await user.click(await screen.findByRole("button", { name: "test_admin" }));

    expect(await screen.findByText("Admin: test_admin")).toBeInTheDocument();
    expect(lastAuditLogRequest(sentRequests)?.query.get("admin")).toBe("2");
    await user.click(screen.getByRole("button", { name: "Remove filter Admin: test_admin" }));
    await waitFor(() => expect(lastAuditLogRequest(sentRequests)?.query.get("admin")).toBeNull());
  });

  it("goes back to the first page when a filter changes", async () => {
    const sentRequests = fakeApi({
      ...auditLogAnswers(),
      "GET /api/admin/audit-log": (request) => {
        const page = Number(request.query.get("page"));
        return { status: 200, body: samplePage([coinAdjustment], { page, count: 60 }) };
      },
    });
    const { user } = renderApp("/admin/audit-log?page=3");
    await screen.findByText("Page 3 of 3");

    await user.selectOptions(screen.getByLabelText("Action"), "Adjusted coins");

    expect(await screen.findByText("Page 1 of 3")).toBeInTheDocument();
    expect(lastAuditLogRequest(sentRequests)?.query.get("page")).toBe("1");
  });

  it("opens with a user's history from the address", async () => {
    const sentRequests = fakeApi(auditLogAnswers());

    renderApp("/admin/audit-log?user=10");

    expect(await screen.findByText("About: sunny_lemon")).toBeInTheDocument();
    expect(lastAuditLogRequest(sentRequests)?.query.get("user")).toBe("10");
  });
});
