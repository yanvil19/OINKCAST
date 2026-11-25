import type { DesignKind } from "../../components/defaultDesigns";

/** What the designer and its settings card say about one kind of design. */
type DesignTexts = {
  cardTitle: string;
  /** Names the pixel board for screen readers. */
  boardLabel: string;
  blankHint: string;
  saveLabel: string;
  savedMessage: string;
  startButton: string;
  editButton: string;
  noDesignYet: string;
  approved: string;
  waiting: string;
  rejected: string;
  /** What everyone sees while the newest design isn't approved. */
  showsDefault: string;
  showsLastDesign: string;
};

export const DESIGN_TEXTS: Record<DesignKind, DesignTexts> = {
  coin: {
    cardTitle: "Room coin",
    boardLabel: "Coin pixels",
    blankHint: "Color at least one pixel to save your coin.",
    saveLabel: "Save coin",
    savedMessage: "Coin saved.",
    startButton: "Design a coin",
    editButton: "Edit coin",
    noDesignYet: "This room uses the default coin.",
    approved: "Everyone in the room picks with this coin.",
    waiting: "An Oinkcast admin will take a quick look at this coin first.",
    rejected: "This coin wasn't approved",
    showsDefault: "the room uses the default coin",
    showsLastDesign: "the room keeps its last coin",
  },
  frame: {
    cardTitle: "Pixel frame",
    boardLabel: "Frame pixels",
    blankHint: "Color at least one pixel to save your frame.",
    saveLabel: "Save frame",
    savedMessage: "Frame saved.",
    startButton: "Design a frame",
    editButton: "Edit frame",
    noDesignYet:
      "Your own little picture, next to your name in every room. Draw one to replace the default piggy.",
    approved: "Players see this frame next to your name in every room you're in.",
    waiting: "An Oinkcast admin will take a quick look at this frame first.",
    rejected: "This frame wasn't approved",
    showsDefault: "players see the default piggy",
    showsLastDesign: "players see your last frame",
  },
};
