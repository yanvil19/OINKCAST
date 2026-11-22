import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PiggyFace, type PiggyMood } from "./PiggyFace";

const EVERY_MOOD: PiggyMood[] = ["happy", "sleepy", "sad", "cheering"];

describe("PiggyFace", () => {
  it.each(EVERY_MOOD)("draws the %s piggy as the same 14 by 12 face", (mood) => {
    const { container } = render(<PiggyFace scale={1} mood={mood} />);

    const picture = container.querySelector("svg");

    expect(picture).toHaveAttribute("viewBox", "0 0 14 12");
  });
});
