import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { fakeApi } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import {
  sampleMe,
  sampleMetricsOverview,
  sampleReadyAdmin,
  sampleReadySuperAdmin,
} from "../../test/sampleData";

const METRICS_ANSWER = {
  "GET /api/admin/metrics/overview": { status: 200, body: sampleMetricsOverview() },
};

describe("AdminDashboardPage", () => {
  it("welcomes an Oinkcast Admin", async () => {
    fakeApi({ "GET /api/me": { status: 200, body: sampleReadyAdmin() }, ...METRICS_ANSWER });

    renderApp("/admin");

    expect(await screen.findByRole("heading", { name: "Welcome, test_admin" })).toBeInTheDocument();
    expect(screen.getByText("Oinkcast Admin")).toBeInTheDocument();
  });

  it("welcomes the Super Admin and mentions settings and managing admins", async () => {
    fakeApi({ "GET /api/me": { status: 200, body: sampleReadySuperAdmin() }, ...METRICS_ANSWER });

    renderApp("/admin");

    expect(await screen.findByRole("heading", { name: "Welcome, test_superadmin" })).toBeInTheDocument();
    expect(screen.getByText("Super Admin")).toBeInTheDocument();
    expect(screen.getByText(/you can also change the/)).toHaveTextContent(
      "you can also change the system settings and add or remove admins.",
    );
  });

  it("links to the system settings from the admin menu", async () => {
    fakeApi({ "GET /api/me": { status: 200, body: sampleReadyAdmin() }, ...METRICS_ANSWER });

    renderApp("/admin");

    const adminMenu = await screen.findByRole("navigation", { name: "Admin menu" });
    expect(within(adminMenu).getByRole("link", { name: "System settings" })).toHaveAttribute(
      "href",
      "/admin/settings",
    );
    expect(within(adminMenu).getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
  });

  it("shows the number cards, grouped", async () => {
    fakeApi({ "GET /api/me": { status: 200, body: sampleReadyAdmin() }, ...METRICS_ANSWER });

    renderApp("/admin");

    const players = await screen.findByRole("region", { name: "Players" });
    expect(within(players).getByText("All players").closest("div")).toHaveTextContent("All players1,234");
    const limits = screen.getByRole("region", { name: "Limits" });
    expect(within(limits).getByText("Emails sent in 24 hours").closest("div")).toHaveTextContent("120 / 300");
  });

  it("asks an admin without 2FA to set it up first", async () => {
    fakeApi({
      "GET /api/me": {
        status: 200,
        body: sampleReadyAdmin({ has_two_factor: false, admin_session_ready: false }),
      },
    });

    renderApp("/admin");

    expect(
      await screen.findByText("Set up 2FA and log in with it to use the admin area."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Set up 2FA" })).toHaveAttribute("href", "/settings/security");
    expect(screen.queryByRole("heading", { name: "Welcome, test_admin" })).not.toBeInTheDocument();
  });

  it("opens the admin area with a code from the app when this session didn't log in with 2FA", async () => {
    // e.g. the admin just set up 2FA in this session.
    let hasConfirmedWithCode = false;
    const sentRequests = fakeApi({
      "GET /api/me": () => ({
        status: 200,
        body: sampleReadyAdmin({ admin_session_ready: hasConfirmedWithCode }),
      }),
      "POST /_allauth/browser/v1/auth/2fa/reauthenticate": () => {
        hasConfirmedWithCode = true;
        return { status: 200, body: { status: 200, meta: { is_authenticated: true } } };
      },
      ...METRICS_ANSWER,
    });
    const { user } = renderApp("/admin");

    await user.type(await screen.findByLabelText("Code from the app"), "123 456");
    await user.click(screen.getByRole("button", { name: "Open the admin area" }));

    expect(await screen.findByRole("heading", { name: "Welcome, test_admin" })).toBeInTheDocument();
    const codeRequest = sentRequests.find(
      (request) => request.path === "/_allauth/browser/v1/auth/2fa/reauthenticate",
    );
    expect(codeRequest?.body).toEqual({ code: "123456" });
  });

  it("shows the not-found page to players", async () => {
    fakeApi({ "GET /api/me": { status: 200, body: sampleMe({ is_admin: false }) } });

    renderApp("/admin");

    expect(await screen.findByRole("heading", { name: "Oink? Page not found" })).toBeInTheDocument();
  });

  it("sends visitors to the login page", async () => {
    fakeApi();

    const { router } = renderApp("/admin");

    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
  });
});
