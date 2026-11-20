import { describe, expect, it, vi } from "vitest";

import { fakeApi } from "../test/fakeApi";
import { sampleSiteConfig } from "../test/sampleData";
import { apiRequest } from "./client";

const GIFT_PATH = "/api/piggybank/gift";

describe("apiRequest", () => {
  it("sends the CSRF token from the cookie with requests that change data", async () => {
    document.cookie = "csrftoken=token-from-cookie; path=/";
    const sentRequests = fakeApi({ [`POST ${GIFT_PATH}`]: { status: 200, body: { balance: 200 } } });

    await apiRequest(GIFT_PATH, { method: "POST" });

    expect(sentRequests[0]?.headers.get("X-CSRFToken")).toBe("token-from-cookie");
  });

  it("asks /api/config for a CSRF cookie before the first request that changes data", async () => {
    const sentRequests = fakeApi({
      "GET /api/config": () => {
        document.cookie = "csrftoken=fresh-token; path=/";
        return { status: 200, body: sampleSiteConfig() };
      },
      [`POST ${GIFT_PATH}`]: { status: 200, body: { balance: 200 } },
    });

    await apiRequest(GIFT_PATH, { method: "POST" });

    expect(sentRequests.map((request) => request.path)).toEqual(["/api/config", GIFT_PATH]);
    expect(sentRequests[1]?.headers.get("X-CSRFToken")).toBe("fresh-token");
  });

  it("turns an Oinkcast error answer into an ApiError with its code", async () => {
    fakeApi({
      [`POST ${GIFT_PATH}`]: {
        status: 409,
        body: { code: "gift_not_ready", message: "Your gift isn't ready yet. Come back soon!", details: {} },
      },
    });

    const request = apiRequest(GIFT_PATH, { method: "POST" });

    await expect(request).rejects.toMatchObject({ code: "gift_not_ready", status: 409 });
  });

  it("turns an allauth error answer into an ApiError with its code", async () => {
    fakeApi({
      "POST /_allauth/browser/v1/auth/login": {
        status: 400,
        body: {
          status: 400,
          errors: [{ code: "invalid", message: "Enter a valid email address.", param: "email" }],
        },
      },
    });

    const request = apiRequest("/_allauth/browser/v1/auth/login", { method: "POST", body: { email: "pig" } });

    await expect(request).rejects.toMatchObject({ code: "invalid", message: "Enter a valid email address." });
  });

  it("turns a throttled allauth answer into a too_many_requests error", async () => {
    fakeApi({ "POST /_allauth/browser/v1/auth/login": { status: 429, body: { status: 429 } } });

    const request = apiRequest("/_allauth/browser/v1/auth/login", { method: "POST" });

    await expect(request).rejects.toMatchObject({ code: "too_many_requests", status: 429 });
  });

  it("turns an answer that isn't JSON into an unexpected_response error", async () => {
    // Django answers a failed CSRF check with an HTML page.
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("<html>Forbidden</html>", { status: 403 }));

    const request = apiRequest("/api/me");

    await expect(request).rejects.toMatchObject({ code: "unexpected_response", status: 403 });
  });

  it("turns a connection failure into a network_error", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));

    const request = apiRequest("/api/me");

    await expect(request).rejects.toMatchObject({ code: "network_error" });
  });
});
