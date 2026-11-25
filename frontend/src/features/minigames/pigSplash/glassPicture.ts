/**
 * Where everything goes in the drawing of a glass, in art pixels (MINIGAMES.md section 4,
 * "Drawing"): the pig, the water, the faucet's drips, the drops and the spilled water.
 * `GlassScene` draws it. Every place is a whole pixel, so the pixel art stays crisp.
 */
import type { FloatieAir, FloatiePigPose } from "./drawFloatiePig";
import {
  actionAt,
  glassAt,
  type PigSplashReplay,
  type SplashAction,
  type SplashMoment,
} from "./pigSplashReplay";

export const SCENE_WIDTH = 44;
export const SCENE_HEIGHT = 78;

// The glass. Its inside is as wide as a floatie pig's canvas.
export const GLASS_LEFT_COLUMN = 4;
export const GLASS_RIGHT_COLUMN = 39;
export const INSIDE_LEFT_COLUMN = GLASS_LEFT_COLUMN + 1;
export const INSIDE_WIDTH = GLASS_RIGHT_COLUMN - INSIDE_LEFT_COLUMN;
/** The top row of water in a glass full to the brim. */
export const BRIM_ROW = 36;
/** The first row under the water. */
export const FLOOR_ROW = 70;
export const TABLE_ROW = 72;
const GLASS_DEPTH = FLOOR_ROW - BRIM_ROW;

// The faucet comes out of the wall at the top right, so its drips fall next to the pig's head.
export const FAUCET_COLUMN = 32;
export const FAUCET_ROW = 2;
export const DRIP_COLUMN = FAUCET_COLUMN;
export const DRIP_WIDTH = 5;
const DRIP_HEIGHT = 6;
/** The first row under the faucet's spout, where a drip forms. */
export const SPOUT_ROW = FAUCET_ROW + 11;
// How long a drip hangs from the spout, and then falls until it lands on the water.
const DRIP_FORMING_STEPS = 3;
const DRIP_FALLING_STEPS = 5;
// The ring a drip makes on the water.
const RIPPLE_STEPS = 3;

/** The first row under a pig waiting above its glass: its feet are right above the brim. */
const WAITING_FEET_ROW = 33;

/** How full the glasses are on the prediction card, before the pigs drop. */
const WAITING_WATER_SHARE = 0.54;

// A floatie only loses part of its air in a splash, so it's drawn smaller early enough to notice.
const FULL_FLOATIE_AIR_SHARE = 0.9;
const SOFT_FLOATIE_AIR_SHARE = 0.82;

// Kicking legs swing out and in this many times in a step.
const KICKS_PER_STEP = 0.5;
// The landing splash lasts this many steps.
const LANDING_STEPS = 8;
const LANDING_DROP_HEIGHT = 20;
const KICK_DROP_HEIGHT = 7;
// How much of the spilling goes by before the water has run down the glass to the table.
const RUN_DOWN_SHARE = 0.35;
const WIDEST_PUDDLE = 4;

/** Drops that jump out of the water: where they start, and how far they drift as they fly. */
const DROPS: readonly { startColumn: number; drift: number; heightShare: number }[] = [
  { startColumn: 12, drift: -5, heightShare: 0.7 },
  { startColumn: 15, drift: -3, heightShare: 1 },
  { startColumn: 28, drift: 3, heightShare: 1 },
  { startColumn: 31, drift: 5, heightShare: 0.7 },
];

export type PixelPlace = {
  column: number;
  row: number;
};

export type GlassPicture = {
  pose: FloatiePigPose;
  air: FloatieAir;
  /** The first row under the pig's feet. */
  feetRow: number;
  /** A drip hangs from the faucet, about to fall. */
  isDripForming: boolean;
  /** The top rows of the faucet's drips on their way down. */
  dripRows: number[];
  /** How many columns wide the ring of the last drip is on the water. 0: no ring. */
  rippleWidth: number;
  /** The top row of the water. */
  waterRow: number;
  /** Waves on the water, from a landing or kicking pig. */
  isChoppy: boolean;
  drops: PixelPlace[];
  /** How many rows the spilled water has run down the outside of the glass. 0: no overflow. */
  spilledRows: number;
  /** How many columns wide the puddle is on each side of the glass. */
  puddleWidth: number;
};

/** The glass on the prediction card: the pig waits above it, and the faucet is about to drip. */
export const WAITING_GLASS_PICTURE: GlassPicture = {
  pose: "resting",
  air: "full",
  feetRow: WAITING_FEET_ROW,
  isDripForming: true,
  dripRows: [],
  rippleWidth: 0,
  waterRow: waterRowFor(WAITING_WATER_SHARE),
  isChoppy: false,
  drops: [],
  spilledRows: 0,
  puddleWidth: 0,
};

/** The top row of the water. Only a glass that overflows is drawn full to the brim. */
function waterRowFor(shareOfBrim: number): number {
  const waterRows = Math.floor(shareOfBrim * GLASS_DEPTH);
  return FLOOR_ROW - Math.min(Math.max(waterRows, 0), GLASS_DEPTH);
}

function floatieAirFor(airShare: number): FloatieAir {
  if (airShare >= FULL_FLOATIE_AIR_SHARE) {
    return "full";
  }
  if (airShare >= SOFT_FLOATIE_AIR_SHARE) {
    return "soft";
  }
  return "flat";
}

/** Drops on their way up and back down, `shareOfFlight` from 0 to 1. */
function dropsAt(waterRow: number, shareOfFlight: number, height: number): PixelPlace[] {
  // 0 on the water, 1 at the top of the jump, 0 back on the water.
  const jump = 4 * shareOfFlight * (1 - shareOfFlight);
  return DROPS.map((drop) => ({
    column: Math.round(drop.startColumn + drop.drift * shareOfFlight),
    row: waterRow - 1 - Math.round(jump * height * drop.heightShare),
  }));
}

/** The faucet's drips at `step`: one forming at the spout, others falling, the last one's ring. */
function dripPictureAt(
  dripSteps: readonly number[],
  step: number,
  waterRow: number,
): Pick<GlassPicture, "isDripForming" | "dripRows" | "rippleWidth"> {
  const longestFall = waterRow - DRIP_HEIGHT - SPOUT_ROW;
  const dripRows: number[] = [];
  let isDripForming = false;
  let rippleWidth = 0;

  for (const landingStep of dripSteps) {
    const stepsUntilLanding = landingStep - step;
    if (stepsUntilLanding > DRIP_FALLING_STEPS) {
      isDripForming ||= stepsUntilLanding <= DRIP_FALLING_STEPS + DRIP_FORMING_STEPS;
    } else if (stepsUntilLanding > 0) {
      // Squared, so the drip falls faster and faster.
      const shareFallen = (1 - stepsUntilLanding / DRIP_FALLING_STEPS) ** 2;
      dripRows.push(SPOUT_ROW + Math.round(longestFall * shareFallen));
    } else if (-stepsUntilLanding < RIPPLE_STEPS) {
      const stepsSinceLanding = -stepsUntilLanding;
      rippleWidth = DRIP_WIDTH + 2 * Math.floor(stepsSinceLanding);
    }
  }
  return { isDripForming, dripRows, rippleWidth };
}

function poseFor(action: SplashAction | null, step: number): FloatiePigPose {
  if (action === null) {
    return "resting";
  }
  if (action.kind === "sip") {
    return "sipping";
  }
  const stepsIntoKick = step - action.startStep;
  const isOut = Math.floor(stepsIntoKick / KICKS_PER_STEP) % 2 === 0;
  return isOut ? "kicking_out" : "kicking_in";
}

/**
 * What a pig's glass looks like at a moment of the replay. `bodyRows` is how many rows of the
 * pig can be under water (from its feet to its neck).
 */
export function glassPictureAt(
  replay: PigSplashReplay,
  pigIndex: number,
  moment: SplashMoment,
  bodyRows: number,
): GlassPicture {
  const glass = glassAt(replay, pigIndex, moment.step);
  const waterRow = waterRowFor(glass.level / replay.brimLevel);
  const afloatFeetRow = waterRow + Math.round(glass.depthShare * bodyRows);

  if (moment.phase === "waiting") {
    // One row up and down, so it hovers over the glass.
    const hoverRows = Math.round(Math.sin(moment.shareOfPhase * 2 * Math.PI));
    return { ...WAITING_GLASS_PICTURE, feetRow: WAITING_FEET_ROW - hoverRows, waterRow };
  }
  if (moment.phase === "falling") {
    // Squared, so the pig falls faster and faster.
    const shareFallen = moment.shareOfPhase ** 2;
    const fallRows = waterRow - WAITING_FEET_ROW;
    return {
      ...WAITING_GLASS_PICTURE,
      pose: "falling",
      feetRow: WAITING_FEET_ROW + Math.round(fallRows * shareFallen),
      waterRow,
    };
  }

  const floatingPicture: GlassPicture = {
    ...WAITING_GLASS_PICTURE,
    air: floatieAirFor(glass.airShare),
    feetRow: afloatFeetRow,
    waterRow,
  };
  if (moment.phase === "spilling") {
    const isOverflowing = pigIndex === replay.overflowPigIndex;
    return isOverflowing ? spillingPicture(floatingPicture, moment.shareOfPhase) : floatingPicture;
  }

  const action = actionAt(replay, pigIndex, moment.step);
  const isLanding = moment.step < LANDING_STEPS;
  const isKicking = action?.kind === "kick";
  let drops: PixelPlace[] = [];
  if (isLanding) {
    drops = dropsAt(waterRow, moment.step / LANDING_STEPS, LANDING_DROP_HEIGHT);
  } else if (isKicking) {
    const shareOfKick = (moment.step - action.startStep) / (action.endStep - action.startStep);
    drops = dropsAt(waterRow, shareOfKick, KICK_DROP_HEIGHT);
  }
  return {
    ...floatingPicture,
    ...dripPictureAt(replay.dripSteps[pigIndex] ?? [], moment.step, waterRow),
    pose: poseFor(action, moment.step),
    isChoppy: isLanding || isKicking,
    drops,
  };
}

/** The first glass to overflow: water runs down its sides and spreads on the table. */
function spillingPicture(floatingPicture: GlassPicture, shareSpilled: number): GlassPicture {
  const longestRun = TABLE_ROW - BRIM_ROW;
  const shareRunDown = Math.min(shareSpilled / RUN_DOWN_SHARE, 1);
  const sharePuddled = Math.max((shareSpilled - RUN_DOWN_SHARE) / (1 - RUN_DOWN_SHARE), 0);
  return {
    ...floatingPicture,
    pose: "cheering",
    isChoppy: true,
    spilledRows: Math.max(Math.round(shareRunDown * longestRun), 1),
    puddleWidth: Math.round(sharePuddled * WIDEST_PUDDLE),
  };
}
