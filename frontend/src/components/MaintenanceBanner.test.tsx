import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { fakeApi } from "../test/fakeApi";
import { renderApp } from "../test/renderApp";
import { sampleMe, sampleSiteConfig } from "../test/sampleData";

const BANNER_TITLE = "Piggy is tidying up.";

describe("MaintenanceBanner", () => {
  it("says what's paused and shows the Super Admin's message while maintenance mode is on", async () => {
    fakeApi({
      "GET /api/config": {
        status: 200,
        body: sampleSiteConfig({ maintenance_mode: true, maintenance_message: "Back at 9pm Manila time." }),
      },
    });

    renderApp("/help");

    const title = await screen.findByText(BANNER_TITLE);
    expect(title.parentElement).toHaveTextContent(
      "Piggy is tidying up. Picks, gifts, new rooms and new predictions are paused for a little while. Back at 9pm Manila time.",
    );
  });

  it("shows no banner while the site runs normally", async () => {
    const sentRequests = fakeApi();

    renderApp("/help");

    await waitFor(() => expect(sentRequests.map((request) => request.path)).toContain("/api/config"));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText(BANNER_TITLE)).not.toBeInTheDocument();
  });

  it("shows the banner as soon as an action comes back paused", async () => {
    let isMaintenanceOn = false;
    fakeApi({
      "GET /api/me": { status: 200, body: sampleMe({ gift_ready: true, next_gift_at: null }) },
      "GET /api/config": () => ({
        status: 200,
        body: sampleSiteConfig({ maintenance_mode: isMaintenanceOn }),
      }),
      "POST /api/piggybank/gift": () => {
        // The Super Admin turned maintenance mode on after the page loaded.
        isMaintenanceOn = true;
        return {
          status: 409,
          body: {
            code: "maintenance_mode",
            message: "Piggy is tidying up. This is paused for a little while.",
            details: {},
          },
        };
      },
    });
    const { user } = renderApp("/");

    await user.click(await screen.findByRole("button", { name: "Open gift (50 coins)" }));

    expect(await screen.findByText(BANNER_TITLE)).toBeInTheDocument();
  });
});
