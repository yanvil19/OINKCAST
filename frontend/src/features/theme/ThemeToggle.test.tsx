import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { fakeDeviceColorScheme } from "../../test/fakeDeviceColorScheme";
import { ThemeToggle } from "./ThemeToggle";

describe("ThemeToggle", () => {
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
