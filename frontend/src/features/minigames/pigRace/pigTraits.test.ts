import { describe, expect, it } from "vitest";

import {
  describePigBody,
  describePigTemper,
  ORDINARY_PIG_LOOKS,
  readPigLooks,
  readPigTemper,
} from "./pigTraits";

describe("readPigLooks", () => {
  it("reads the looks the server sent", () => {
    const looks = readPigLooks({ ...ORDINARY_PIG_LOOKS, leg_length: "tall", coat: "latte" });

    expect(looks.leg_length).toBe("tall");
    expect(looks.coat).toBe("latte");
  });

  it("draws an ordinary trait in place of one it doesn't know", () => {
    const looks = readPigLooks({ leg_length: "rocket_legs" });

    expect(looks).toEqual(ORDINARY_PIG_LOOKS);
  });
});

describe("readPigTemper", () => {
  it("is unknown before the race, while the server hides it", () => {
    expect(readPigTemper({ ...ORDINARY_PIG_LOOKS })).toBeNull();
  });

  it("is known after the race", () => {
    const temper = readPigTemper({ ...ORDINARY_PIG_LOOKS, energy: "quick_start", focus: "curious" });

    expect(temper).toEqual({ energy: "quick_start", focus: "curious" });
  });
});

describe("describePigBody", () => {
  it("names only what's special about the pig", () => {
    const description = describePigBody({
      ...ORDINARY_PIG_LOOKS,
      leg_length: "tall",
      leg_thickness: "chunky",
      leg_slope: "forward",
      head_size: "big",
    });

    expect(description).toBe("Tall, chunky legs, leaning forward, big head");
  });

  it("mentions sleepy eyes, since a sleepy pig dozes off more often", () => {
    expect(describePigBody({ ...ORDINARY_PIG_LOOKS, eyes: "sleepy" })).toBe("Sleepy eyes");
  });

  it("says when a pig is ordinary", () => {
    expect(describePigBody(ORDINARY_PIG_LOOKS)).toBe("An ordinary pig");
  });
});

describe("describePigTemper", () => {
  it("says how the pig runs", () => {
    expect(describePigTemper({ energy: "strong_finish", focus: "very_curious" })).toBe(
      "Finishes strong and stops to sniff a lot.",
    );
  });
});
