import { isRecord } from "../../api/client";

/** Sent along to the home page when the room that was open got deleted, so it can say so. */
export type RoomClosedState = {
  roomClosed: true;
};

export const ROOM_CLOSED_STATE: RoomClosedState = { roomClosed: true };

/** True right after the room the player had open was deleted (by its owner, or while watching it). */
export function isRoomClosedState(state: unknown): boolean {
  return isRecord(state) && state.roomClosed === true;
}
