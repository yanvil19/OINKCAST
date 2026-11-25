import { describe, expect, it } from "vitest";

import {
  describeFloatiePig,
  describeFloatiePigTemper,
  ORDINARY_FLOATIE_PIG_LOOKS,
  readFloatiePigLooks,
  readFloatiePigTemper,
} from "./floatiePigTraits";

describe("readFloatiePigLooks", () => {
  it("reads the looks the server sent", () => {
    const looks = readFloatiePigLooks({
      ...ORDINARY_FLOATIE_PIG_LOOKS,
      floatie_style: "duck",
      coat: "latte",
    });

    expect(looks.floatie_style).toBe("duck");
    expect(looks.coat).toBe("latte");
  });

  it("draws an ordinary trait in place of one it doesn't know", () => {
    const looks = readFloatiePigLooks({ floatie_style: "submarine" });

    expect(looks).toEqual(ORDINARY_FLOATIE_PIG_LOOKS);
  });
});

describe("readFloatiePigTemper", () => {
  it("is unknown before the splash, while the server hides it", () => {
    expect(readFloatiePigTemper({ ...ORDINARY_FLOATIE_PIG_LOOKS })).toBeNull();
  });

  it("is known after the splash", () => {
    const temper = readFloatiePigTemper({
      ...ORDINARY_FLOATIE_PIG_LOOKS,
      leak: "fast",
      kicks: "calm",
      thirst: "thirsty",
    });

    expect(temper).toEqual({ leak: "fast", kicks: "calm", thirst: "thirsty" });
  });
});

describe("describeFloatiePig", () => {
  it("names only what's special about how the pig floats", () => {
    const description = describeFloatiePig({
      ...ORDINARY_FLOATIE_PIG_LOOKS,
      belly: "very_chubby",
      head_size: "giant",
      leg_length: "tall",
      floatie_size: "tiny",
    });

    expect(description).toBe("Very chubby, giant head, tall legs, tiny floatie");
  });

  it("leaves out looks that don't change how it floats", () => {
    const description = describeFloatiePig({
      ...ORDINARY_FLOATIE_PIG_LOOKS,
      ears: "giant_floppy",
      snout: "huge",
    });

    expect(description).toBe("An ordinary pig");
  });
});

describe("describeFloatiePigTemper", () => {
  it("says how the pig behaved in the water", () => {
    const description = describeFloatiePigTemper({
      leak: "fast",
      kicks: "very_wriggly",
      thirst: "not_thirsty",
    });

    expect(description).toBe("Leaks fast, kicks a lot, never sips.");
  });
});
