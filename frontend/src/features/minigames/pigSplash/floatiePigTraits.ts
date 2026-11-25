/**
 * A floatie pig's traits, as the server sends them (MINIGAMES.md section 4, "Genes"). The options
 * match `backend/apps/minigames/pig_splash/genes.py`. Looks are always sent; the temper (leak,
 * kicks and thirst) only after the splash, so it can't give the result away.
 */
import { knownOption } from "../pigs/knownOption";

export const FLOATIE_PIG_LOOK_OPTIONS = {
  belly: ["slim", "round", "chubby", "very_chubby"],
  head_size: ["small", "normal", "big", "giant"],
  leg_length: ["stubby", "short", "normal", "tall"],
  floatie_size: ["tiny", "small", "normal", "big"],
  floatie_style: ["stripes", "dots", "donut", "duck"],
  floatie_color: ["lemon", "rose", "mint", "grape"],
  snout: ["button", "normal", "big", "huge"],
  ears: ["tiny", "pointy", "floppy", "giant_floppy"],
  eyes: ["dots", "big", "sleepy", "sparkly"],
  coat: ["bubblegum", "peach", "latte", "lavender"],
  pattern: ["none", "spots", "patch", "stripes"],
  pattern_color: ["grape", "sky", "mint", "lemon"],
} as const;

export const FLOATIE_PIG_TEMPER_OPTIONS = {
  leak: ["tiny", "slow", "fast", "hissing"],
  kicks: ["calm", "steady", "wriggly", "very_wriggly"],
  thirst: ["not_thirsty", "steady", "thirsty", "very_thirsty"],
} as const;

type LookOptions = typeof FLOATIE_PIG_LOOK_OPTIONS;
type TemperOptions = typeof FLOATIE_PIG_TEMPER_OPTIONS;

/** How a floatie pig looks: one option for each look gene. */
export type FloatiePigLooks = { [GeneName in keyof LookOptions]: LookOptions[GeneName][number] };

/** How a floatie pig behaves in the water. Only known after the splash. */
export type FloatiePigTemper = { [GeneName in keyof TemperOptions]: TemperOptions[GeneName][number] };

/** The most common option of each gene: what a pig looks like when a trait is unknown. */
export const ORDINARY_FLOATIE_PIG_LOOKS: FloatiePigLooks = {
  belly: "round",
  head_size: "normal",
  leg_length: "normal",
  floatie_size: "normal",
  floatie_style: "stripes",
  floatie_color: "lemon",
  snout: "normal",
  ears: "pointy",
  eyes: "dots",
  coat: "bubblegum",
  pattern: "none",
  pattern_color: "grape",
};

/** A pig's looks from the traits the server sent. */
export function readFloatiePigLooks(traits: Record<string, string>): FloatiePigLooks {
  const options = FLOATIE_PIG_LOOK_OPTIONS;
  const ordinary = ORDINARY_FLOATIE_PIG_LOOKS;
  return {
    belly: knownOption(traits.belly, options.belly, ordinary.belly),
    head_size: knownOption(traits.head_size, options.head_size, ordinary.head_size),
    leg_length: knownOption(traits.leg_length, options.leg_length, ordinary.leg_length),
    floatie_size: knownOption(traits.floatie_size, options.floatie_size, ordinary.floatie_size),
    floatie_style: knownOption(traits.floatie_style, options.floatie_style, ordinary.floatie_style),
    floatie_color: knownOption(traits.floatie_color, options.floatie_color, ordinary.floatie_color),
    snout: knownOption(traits.snout, options.snout, ordinary.snout),
    ears: knownOption(traits.ears, options.ears, ordinary.ears),
    eyes: knownOption(traits.eyes, options.eyes, ordinary.eyes),
    coat: knownOption(traits.coat, options.coat, ordinary.coat),
    pattern: knownOption(traits.pattern, options.pattern, ordinary.pattern),
    pattern_color: knownOption(traits.pattern_color, options.pattern_color, ordinary.pattern_color),
  };
}

/** A pig's temper, or null while the server keeps it hidden (before the splash). */
export function readFloatiePigTemper(traits: Record<string, string>): FloatiePigTemper | null {
  const leak = FLOATIE_PIG_TEMPER_OPTIONS.leak.find((option) => option === traits.leak);
  const kicks = FLOATIE_PIG_TEMPER_OPTIONS.kicks.find((option) => option === traits.kicks);
  const thirst = FLOATIE_PIG_TEMPER_OPTIONS.thirst.find((option) => option === traits.thirst);
  if (leak === undefined || kicks === undefined || thirst === undefined) {
    return null;
  }
  return { leak, kicks, thirst };
}

// Words for the traits that matter in the water. An empty string means "nothing special".
const BELLY_WORDS: Record<FloatiePigLooks["belly"], string> = {
  slim: "slim",
  round: "",
  chubby: "chubby",
  very_chubby: "very chubby",
};
const HEAD_SIZE_WORDS: Record<FloatiePigLooks["head_size"], string> = {
  small: "small head",
  normal: "",
  big: "big head",
  giant: "giant head",
};
const LEG_LENGTH_WORDS: Record<FloatiePigLooks["leg_length"], string> = {
  stubby: "stubby legs",
  short: "short legs",
  normal: "",
  tall: "tall legs",
};
const FLOATIE_SIZE_WORDS: Record<FloatiePigLooks["floatie_size"], string> = {
  tiny: "tiny floatie",
  small: "small floatie",
  normal: "",
  big: "big floatie",
};
const LEAK_WORDS: Record<FloatiePigTemper["leak"], string> = {
  tiny: "Hardly leaks",
  slow: "Leaks slowly",
  fast: "Leaks fast",
  hissing: "Leaks with a hiss",
};
const KICKS_WORDS: Record<FloatiePigTemper["kicks"], string> = {
  calm: "hardly kicks",
  steady: "kicks now and then",
  wriggly: "kicks often",
  very_wriggly: "kicks a lot",
};
const THIRST_WORDS: Record<FloatiePigTemper["thirst"], string> = {
  not_thirsty: "never sips",
  steady: "rarely sips",
  thirsty: "sips now and then",
  very_thirsty: "sips a lot",
};

/**
 * What changes how deep a pig floats, in words: "Chubby, giant head, tiny floatie". The picture
 * shows the same, and this reads it out for everyone.
 */
export function describeFloatiePig(looks: FloatiePigLooks): string {
  const phrases = [
    BELLY_WORDS[looks.belly],
    HEAD_SIZE_WORDS[looks.head_size],
    LEG_LENGTH_WORDS[looks.leg_length],
    FLOATIE_SIZE_WORDS[looks.floatie_size],
  ];
  const notablePhrases = phrases.filter((phrase) => phrase !== "");
  if (notablePhrases.length === 0) {
    return "An ordinary pig";
  }
  const description = notablePhrases.join(", ");
  return description.charAt(0).toUpperCase() + description.slice(1);
}

/** "Leaks fast, kicks a lot, never sips." */
export function describeFloatiePigTemper(temper: FloatiePigTemper): string {
  const leakWords = LEAK_WORDS[temper.leak];
  const kicksWords = KICKS_WORDS[temper.kicks];
  const thirstWords = THIRST_WORDS[temper.thirst];
  return `${leakWords}, ${kicksWords}, ${thirstWords}.`;
}
