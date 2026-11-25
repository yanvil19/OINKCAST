import { useQuery } from "@tanstack/react-query";

import { fetchMembers, fetchMyRooms, fetchPublicRooms, fetchRoom } from "../../api/rooms";
import { usePagedQuery } from "../../hooks/usePagedQuery";

/**
 * Query keys for rooms. Everything about rooms starts with "rooms", so joining, leaving or
 * creating a room can refresh every list at once with `invalidateQueries({ queryKey: ROOMS_QUERY_KEY })`.
 */
export const ROOMS_QUERY_KEY = ["rooms"];
export const MY_ROOMS_QUERY_KEY = ["rooms", "mine"];

export function publicRoomsQueryKey(search: string) {
  return ["rooms", "public", search];
}

export function roomQueryKey(roomId: number) {
  return ["rooms", "detail", roomId];
}

export function membersQueryKey(roomId: number) {
  return ["rooms", "members", roomId];
}

/** One page of the rooms I own or joined, newest first. */
export function useMyRooms(page: number) {
  return usePagedQuery({ listKey: MY_ROOMS_QUERY_KEY, page, fetchPage: fetchMyRooms });
}

/** One page of the public rooms whose name contains `search` (all of them when it's empty). */
export function usePublicRooms(search: string, page: number) {
  return usePagedQuery({
    listKey: publicRoomsQueryKey(search),
    page,
    fetchPage: (pageToFetch) => fetchPublicRooms(pageToFetch, search),
  });
}

/** One room's details for the room page. */
export function useRoom(roomId: number) {
  return useQuery({
    queryKey: roomQueryKey(roomId),
    queryFn: () => fetchRoom(roomId),
  });
}

/** One page of a room's members: the owner first, then mods, then members. */
export function useMembers(roomId: number, page: number) {
  return usePagedQuery({
    listKey: membersQueryKey(roomId),
    page,
    fetchPage: (pageToFetch) => fetchMembers(roomId, pageToFetch),
  });
}
