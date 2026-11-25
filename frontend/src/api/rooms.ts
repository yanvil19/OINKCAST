/**
 * Rooms and members (BACKEND.md section 4, "Rooms"). Field names match the server's JSON.
 * Errors come back as an `ApiError` with the server's code, e.g. `room_full`,
 * `invalid_invite_code`, `too_many_rooms` or `owner_cannot_leave`.
 */
import type { CoinPixels } from "../components/coinArt";
import { apiRequest } from "./client";
import { pageQuery, SHORT_PAGE_SIZE, type Page } from "./pagination";

export type RoomVisibility = "private" | "public";
export type RoomRole = "owner" | "mod" | "member";

/** Who someone is, as other players may see them: never their email or balance. */
export type UserSummary = {
  id: number;
  username: string;
  avatar_url: string | null;
};

/** A room in a list (my rooms, Explore). */
export type RoomCard = {
  id: number;
  name: string;
  visibility: RoomVisibility;
  member_count: number;
  /** The most members the room can have right now. */
  member_limit: number;
  /** Null when I'm not a member. */
  my_role: RoomRole | null;
  /** The room's approved coin design, or null for the default coin. */
  coin: CoinPixels | null;
  created_at: string;
};

/** "approved", or "pending_review" while the AI check flagged it, or "rejected" by an admin. */
export type CoinDesignStatus = "approved" | "pending_review" | "rejected";

/** The owner's own view of their coin design, with its review status. */
export type MyCoinDesign = CoinPixels & {
  id: number;
  status: CoinDesignStatus;
  ai_flag_reason: string | null;
  updated_at: string;
};

/** Everything the room page shows about a room, for the logged-in player. */
export type RoomDetail = {
  id: number;
  name: string;
  visibility: RoomVisibility;
  tier: string;
  member_count: number;
  /** The owner's setting. */
  member_limit: number;
  /** The limit that applies right now (the setting, capped by the free room limit). */
  effective_member_limit: number;
  is_full: boolean;
  my_role: RoomRole | null;
  /** Only the owner and mods get the invite code. */
  invite_code: string | null;
  coin: CoinPixels | null;
  /** Only the owner gets this. */
  my_coin_design: MyCoinDesign | null;
  /** An Oinkcast Admin looking at a room they're not in, for moderation (read only). */
  viewer_is_admin: boolean;
  created_at: string;
  server_time: string;
};

/** One page of my rooms. */
export type MyRoomsPage = Page<RoomCard> & {
  /** How many rooms I own, on every page together. */
  owned_room_count: number;
};

export type Member = {
  user: UserSummary;
  role: RoomRole;
  joined_at: string;
};

export type RoomDetailsChange = {
  name?: string;
  visibility?: RoomVisibility;
  member_limit?: number;
};

export type NewRoom = {
  name: string;
  visibility: RoomVisibility;
  member_limit: number;
};

/** Rooms I own or joined, newest first. */
export function fetchMyRooms(page: number): Promise<MyRoomsPage> {
  return apiRequest<MyRoomsPage>(`/api/rooms/mine?${pageQuery(page, SHORT_PAGE_SIZE)}`);
}

/** Public rooms, newest first, optionally only names containing `search`. */
export function fetchPublicRooms(page: number, search: string): Promise<Page<RoomCard>> {
  const filters: Record<string, string> = {};
  if (search !== "") {
    filters.search = search;
  }
  return apiRequest<Page<RoomCard>>(`/api/rooms/public?${pageQuery(page, SHORT_PAGE_SIZE, filters)}`);
}

export function fetchRoom(roomId: number): Promise<RoomDetail> {
  return apiRequest<RoomDetail>(`/api/rooms/${roomId}`);
}

/** Members with their roles: the owner first, then mods, then members. */
export function fetchMembers(roomId: number, page: number): Promise<Page<Member>> {
  return apiRequest<Page<Member>>(`/api/rooms/${roomId}/members?${pageQuery(page, SHORT_PAGE_SIZE)}`);
}

/** Make a room. I become its owner. Throws `too_many_rooms` at the owned rooms limit. */
export function createRoom(newRoom: NewRoom): Promise<RoomDetail> {
  return apiRequest<RoomDetail>("/api/rooms", { method: "POST", body: newRoom });
}

/** Change the name, visibility or member limit (owner). Only the fields given change. */
export function updateRoom(roomId: number, change: RoomDetailsChange): Promise<RoomDetail> {
  return apiRequest<RoomDetail>(`/api/rooms/${roomId}`, { method: "PATCH", body: change });
}

/** Delete the room (owner). Open predictions are cancelled and everyone gets their coins back. */
export async function deleteRoom(roomId: number): Promise<void> {
  await apiRequest(`/api/rooms/${roomId}`, { method: "DELETE" });
}

/** Join a public room. */
export function joinPublicRoom(roomId: number): Promise<RoomDetail> {
  return apiRequest<RoomDetail>(`/api/rooms/${roomId}/join`, { method: "POST" });
}

/** Join a room with its invite code, e.g. "BUNNY-7KQ2MX". */
export function joinByInviteCode(inviteCode: string): Promise<RoomDetail> {
  return apiRequest<RoomDetail>(`/api/rooms/join/${encodeURIComponent(inviteCode)}`, { method: "POST" });
}

/** Leave a room. The owner can't (they delete the room instead). */
export async function leaveRoom(roomId: number): Promise<void> {
  await apiRequest(`/api/rooms/${roomId}/leave`, { method: "POST" });
}

/** Make a new invite code (owner). The old one stops working. */
export async function makeNewInviteCode(roomId: number): Promise<string> {
  const answer = await apiRequest<{ invite_code: string }>(`/api/rooms/${roomId}/invite-code`, {
    method: "POST",
  });
  return answer.invite_code;
}

/** Make a member a mod, or a mod a member again (owner). */
export function setMod(roomId: number, userId: number, shouldBeMod: boolean): Promise<Member> {
  const path = `/api/rooms/${roomId}/mods/${userId}`;
  if (shouldBeMod) {
    return apiRequest<Member>(path, { method: "POST" });
  }
  return apiRequest<Member>(path, { method: "DELETE" });
}
