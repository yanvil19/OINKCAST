import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { fakeDeviceColorScheme } from "../../test/fakeDeviceColorScheme";
import { paintThemeChange } from "./themePaint";
import { ThemeToggle } from "./ThemeToggle";

// The real paint needs a browser with view transitions (themePaint.test.ts covers it).
// This stand-in switches the theme at once, so these tests can see when a paint was asked for.
vi.mock("./themePaint", () => ({
  paintThemeChange: vi.fn((switchTheme: () => void) => switchTheme()),
}));

describe("ThemeToggle", () => {
  beforeEach(() => {
    vi.mocked(paintThemeChange).mockClear();
  });

  it("paints the new colors over the page when the picked theme changes them", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);

    await user.click(screen.getByRole("button", { name: "Dark" }));

    expect(paintThemeChange).toHaveBeenCalledOnce();
    expect(document.documentElement).toHaveClass("dark");
  });

  it("switches without painting when the picked theme keeps the same colors", async () => {
    // The device prefers light, and the page follows it, so picking Light changes no colors.
    const user = userEvent.setup();
    render(<ThemeToggle />);

    await user.click(screen.getByRole("button", { name: "Light" }));

    expect(paintThemeChange).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Light" })).toHaveAttribute("aria-pressed", "true");
  });

  it("turns on the dark theme and remembers it when Dark is picked", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);

    await user.click(screen.getByRole("button", { name: "Dark" }));

    expect(document.documentElement).toHaveClass("dark");
    expect(window.localStorage.getItem("oinkcast-theme")).toBe("dark");
  });

  it("follows the device's dark setting when System is picked", async () => {
    fakeDeviceColorScheme("dark");
    window.localStorage.setItem("oinkcast-theme", "light");
    const user = userEvent.setup();
    render(<ThemeToggle />);

    await user.click(screen.getByRole("button", { name: "System" }));

    expect(document.documentElement).toHaveClass("dark");
    expect(window.localStorage.getItem("oinkcast-theme")).toBeNull();
  });

  it("starts with the saved choice selected", () => {
    window.localStorage.setItem("oinkcast-theme", "light");

    render(<ThemeToggle />);

    expect(screen.getByRole("button", { name: "Light" })).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement).not.toHaveClass("dark");
  });
});
