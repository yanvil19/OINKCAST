import { apiRequest } from "./client";

// Field names match the server's JSON (BACKEND.md section 4, "Landing").

/** How many players who shared this country are online now. */
export type CountryOnline = {
  /** An ISO code like "PH", from the world map's list. */
  country: string;
  players_online: number;
};

/** GET /api/landing: the landing page's live numbers. The server counts them every 10 seconds. */
export type LandingStats = {
  /** Coins in every player's piggy bank. */
  total_coins: number;
  /** Everyone online now, with or without a country. */
  players_online: number;
  /** Only the countries with someone online. */
  countries: CountryOnline[];
};

/** The landing page's live numbers. No login needed. */
export function fetchLandingStats(): Promise<LandingStats> {
  return apiRequest<LandingStats>("/api/landing");
}
