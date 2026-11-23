/**
 * A pig's traits, as the server sends them (MINIGAMES.md section 3, "Genes"). The options match
 * `backend/apps/minigames/pig_race/genes.py`. Looks are always sent; the temper (energy and
 * focus) only after the race, so it can't give the result away.
 */

export const PIG_LOOK_OPTIONS = {
  body_length: ["short", "normal", "long", "sausage"],
  belly: ["slim", "round", "chubby", "very_chubby"],
  leg_length: ["stubby", "short", "normal", "tall"],
  leg_thickness: ["thin", "normal", "thick", "chunky"],
  leg_slope: ["back", "straight", "forward", "far_forward"],
  head_size: ["small", "normal", "big", "giant"],
  snout: ["button", "normal", "big", "huge"],
  ears: ["tiny", "pointy", "floppy", "giant_floppy"],
  eyes: ["dots", "big", "sleepy", "sparkly"],
  tail: ["straight", "curl", "double_curl", "tiny"],
  coat: ["bubblegum", "peach", "latte", "lavender"],
  pattern: ["none", "spots", "patch", "stripes"],
  pattern_color: ["grape", "sky", "mint", "lemon"],
} as const;

export const PIG_TEMPER_OPTIONS = {
  energy: ["steady", "quick_start", "strong_finish", "fades"],
  focus: ["focused", "steady", "curious", "very_curious"],
} as const;

type LookOptions = typeof PIG_LOOK_OPTIONS;
type TemperOptions = typeof PIG_TEMPER_OPTIONS;

/** How a pig looks: one option for each look gene. */
export type PigLooks = { [GeneName in keyof LookOptions]: LookOptions[GeneName][number] };

/** How a pig behaves on the track. Only known after the race. */
export type PigTemper = { [GeneName in keyof TemperOptions]: TemperOptions[GeneName][number] };

/** The most common option of each gene: what a pig looks like when a trait is unknown. */
export const ORDINARY_PIG_LOOKS: PigLooks = {
  body_length: "normal",
  belly: "round",
  leg_length: "normal",
  leg_thickness: "normal",
  leg_slope: "straight",
  head_size: "normal",
  snout: "normal",
  ears: "floppy",
  eyes: "dots",
  tail: "curl",
  coat: "bubblegum",
  pattern: "none",
  pattern_color: "grape",
};

/** `value` if it's one of `options`, else `fallback` (e.g. an option a newer server added). */
function knownOption<Option extends string>(
  value: string | undefined,
  options: readonly Option[],
  fallback: Option,
): Option {
  const match = options.find((option) => option === value);
  return match ?? fallback;
}

/** A pig's looks from the traits the server sent. */
export function readPigLooks(traits: Record<string, string>): PigLooks {
  const ordinary = ORDINARY_PIG_LOOKS;
  return {
    body_length: knownOption(traits.body_length, PIG_LOOK_OPTIONS.body_length, ordinary.body_length),
    belly: knownOption(traits.belly, PIG_LOOK_OPTIONS.belly, ordinary.belly),
    leg_length: knownOption(traits.leg_length, PIG_LOOK_OPTIONS.leg_length, ordinary.leg_length),
    leg_thickness: knownOption(traits.leg_thickness, PIG_LOOK_OPTIONS.leg_thickness, ordinary.leg_thickness),
    leg_slope: knownOption(traits.leg_slope, PIG_LOOK_OPTIONS.leg_slope, ordinary.leg_slope),
    head_size: knownOption(traits.head_size, PIG_LOOK_OPTIONS.head_size, ordinary.head_size),
    snout: knownOption(traits.snout, PIG_LOOK_OPTIONS.snout, ordinary.snout),
    ears: knownOption(traits.ears, PIG_LOOK_OPTIONS.ears, ordinary.ears),
    eyes: knownOption(traits.eyes, PIG_LOOK_OPTIONS.eyes, ordinary.eyes),
    tail: knownOption(traits.tail, PIG_LOOK_OPTIONS.tail, ordinary.tail),
    coat: knownOption(traits.coat, PIG_LOOK_OPTIONS.coat, ordinary.coat),
    pattern: knownOption(traits.pattern, PIG_LOOK_OPTIONS.pattern, ordinary.pattern),
    pattern_color: knownOption(traits.pattern_color, PIG_LOOK_OPTIONS.pattern_color, ordinary.pattern_color),
  };
}

/** A pig's temper, or null while the server keeps it hidden (before the race). */
export function readPigTemper(traits: Record<string, string>): PigTemper | null {
  const energy = PIG_TEMPER_OPTIONS.energy.find((option) => option === traits.energy);
  const focus = PIG_TEMPER_OPTIONS.focus.find((option) => option === traits.focus);
  if (energy === undefined || focus === undefined) {
    return null;
  }
  return { energy, focus };
}

// Words for the traits that matter on the track. An empty string means "nothing special".
const LEG_LENGTH_WORDS: Record<PigLooks["leg_length"], string> = {
  stubby: "stubby",
  short: "short",
  normal: "",
  tall: "tall",
};
const LEG_THICKNESS_WORDS: Record<PigLooks["leg_thickness"], string> = {
  thin: "thin",
  normal: "",
  thick: "thick",
  chunky: "chunky",
};
const LEG_SLOPE_WORDS: Record<PigLooks["leg_slope"], string> = {
  back: "leaning back",
  straight: "",
  forward: "leaning forward",
  far_forward: "leaning far forward",
};
const BODY_LENGTH_WORDS: Record<PigLooks["body_length"], string> = {
  short: "short body",
  normal: "",
  long: "long body",
  sausage: "sausage body",
};
const BELLY_WORDS: Record<PigLooks["belly"], string> = {
  slim: "slim",
  round: "",
  chubby: "chubby",
  very_chubby: "very chubby",
};
const HEAD_SIZE_WORDS: Record<PigLooks["head_size"], string> = {
  small: "small head",
  normal: "",
  big: "big head",
  giant: "giant head",
};
const EYES_WORDS: Record<PigLooks["eyes"], string> = {
  dots: "",
  big: "",
  sleepy: "sleepy eyes",
  sparkly: "",
};
const ENERGY_WORDS: Record<PigTemper["energy"], string> = {
  steady: "Keeps a steady pace",
  quick_start: "Starts fast",
  strong_finish: "Finishes strong",
  fades: "Slows down late",
};
const FOCUS_WORDS: Record<PigTemper["focus"], string> = {
  focused: "never stops to sniff",
  steady: "rarely stops to sniff",
  curious: "stops to sniff now and then",
  very_curious: "stops to sniff a lot",
};

/**
 * The parts of a pig's body that change how it runs, in words: "Tall, chunky legs, leaning
 * forward, big head". The picture shows the same, and this reads it out for everyone.
 */
export function describePigBody(looks: PigLooks): string {
  const legWords = [LEG_LENGTH_WORDS[looks.leg_length], LEG_THICKNESS_WORDS[looks.leg_thickness]].filter(
    (word) => word !== "",
  );
  const phrases: string[] = [];
  if (legWords.length > 0) {
    phrases.push(`${legWords.join(", ")} legs`);
  }
  phrases.push(LEG_SLOPE_WORDS[looks.leg_slope]);
  phrases.push(BODY_LENGTH_WORDS[looks.body_length]);
  phrases.push(BELLY_WORDS[looks.belly]);
  phrases.push(HEAD_SIZE_WORDS[looks.head_size]);
  // Sleepy eyes doze off more often in the race.
  phrases.push(EYES_WORDS[looks.eyes]);

  const notablePhrases = phrases.filter((phrase) => phrase !== "");
  if (notablePhrases.length === 0) {
    return "An ordinary pig";
  }
  const description = notablePhrases.join(", ");
  return description.charAt(0).toUpperCase() + description.slice(1);
}

/** "Starts fast and stops to sniff a lot." */
export function describePigTemper(temper: PigTemper): string {
  return `${ENERGY_WORDS[temper.energy]} and ${FOCUS_WORDS[temper.focus]}.`;
}
