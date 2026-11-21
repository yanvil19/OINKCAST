import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { nextPageNumber } from "../../api/pagination";
import { fetchMembers, fetchMyRooms, fetchPublicRooms, fetchRoom } from "../../api/rooms";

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

/** Rooms I own or joined, one page at a time ("Show more"). */
export function useMyRooms() {
  return useInfiniteQuery({
    queryKey: MY_ROOMS_QUERY_KEY,
    queryFn: ({ pageParam }) => fetchMyRooms(pageParam),
    initialPageParam: 1,
    getNextPageParam: nextPageNumber,
  });
}

/** Public rooms whose name contains `search` (all of them when it's empty). */
export function usePublicRooms(search: string) {
  return useInfiniteQuery({
    queryKey: publicRoomsQueryKey(search),
    queryFn: ({ pageParam }) => fetchPublicRooms(pageParam, search),
    initialPageParam: 1,
    getNextPageParam: nextPageNumber,
  });
}

/** One room's details for the room page. */
export function useRoom(roomId: number) {
  return useQuery({
    queryKey: roomQueryKey(roomId),
    queryFn: () => fetchRoom(roomId),
  });
}

/** A room's members (owner first, then mods), one page at a time ("Show more"). */
export function useMembers(roomId: number) {
  return useInfiniteQuery({
    queryKey: membersQueryKey(roomId),
    queryFn: ({ pageParam }) => fetchMembers(roomId, pageParam),
    initialPageParam: 1,
    getNextPageParam: nextPageNumber,
  });
}
