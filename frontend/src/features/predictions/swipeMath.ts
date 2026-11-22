/** Which way a card is swiped: left shows the next prediction, right the one before. */
export type SwipeDirection = "left" | "right";

// A drag starts after the finger moves this far sideways (and more sideways than up or down),
// so taps and page scrolling still work on the card.
export const DRAG_START_DISTANCE_PX = 10;
// Let go after dragging this far and the card swings out and tucks under the deck; less, and it springs back.
export const SWIPE_DISTANCE_PX = 80;
// The card tilts 1 degree for every 20 pixels it's dragged, up to 12 degrees.
const DRAG_PX_PER_DEGREE = 20;
const MOST_TILT_DEGREES = 12;
// At the first or last card the drag only follows the finger a little, like a rubber band.
const RUBBER_BAND_SHARE = 0.25;

/** The direction of a sideways drag. */
export function directionOf(dragDistanceX: number): SwipeDirection {
  if (dragDistanceX < 0) {
    return "left";
  }
  return "right";
}

/**
 * True once a press has moved far enough sideways to be a swipe. A mostly up-and-down move is a
 * page scroll, not a swipe.
 */
export function isSidewaysDrag(distanceX: number, distanceY: number): boolean {
  const sidewaysDistance = Math.abs(distanceX);
  return sidewaysDistance >= DRAG_START_DISTANCE_PX && sidewaysDistance > Math.abs(distanceY);
}

/** True when a mostly up-and-down move is long enough to be a page scroll. */
export function isUpDownScroll(distanceX: number, distanceY: number): boolean {
  const upDownDistance = Math.abs(distanceY);
  return upDownDistance >= DRAG_START_DISTANCE_PX && upDownDistance > Math.abs(distanceX);
}

/** How far the card moves for a drag: all the way, or only a little when it can't go that way. */
export function cardOffsetFor(dragDistanceX: number, canGoThatWay: boolean): number {
  if (canGoThatWay) {
    return dragDistanceX;
  }
  return dragDistanceX * RUBBER_BAND_SHARE;
}

/** The card's tilt in degrees while it's dragged: it leans the way it's going. */
export function tiltFor(cardOffsetX: number): number {
  const tiltDegrees = cardOffsetX / DRAG_PX_PER_DEGREE;
  return Math.max(-MOST_TILT_DEGREES, Math.min(MOST_TILT_DEGREES, tiltDegrees));
}

/** True when a drag let go here is far enough to send the card away. */
export function isFarEnoughToSwipe(dragDistanceX: number): boolean {
  return Math.abs(dragDistanceX) >= SWIPE_DISTANCE_PX;
}
