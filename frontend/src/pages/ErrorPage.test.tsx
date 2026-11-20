import { render, screen } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { describe, expect, it, vi } from "vitest";

import { ErrorPage } from "./ErrorPage";

const INTERNAL_ERROR_DETAILS = "Cannot read properties of undefined (reading 'piggy_bank')";

function PageThatCrashes(): never {
  throw new Error(INTERNAL_ERROR_DETAILS);
}

function renderCrashingPage() {
  const router = createMemoryRouter([
    { path: "/", element: <PageThatCrashes />, errorElement: <ErrorPage /> },
  ]);
  render(<RouterProvider router={router} />);
}

describe("ErrorPage", () => {
  it("shows a friendly message without the error details when a page crashes", async () => {
    // React and React Router log the crash to the console on purpose. Keep the test output quiet.
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});

    renderCrashingPage();

    expect(await screen.findByRole("heading", { name: "Oops! Piggy tripped 🐷" })).toBeInTheDocument();
    expect(screen.queryByText(INTERNAL_ERROR_DETAILS, { exact: false })).not.toBeInTheDocument();
  });
});
