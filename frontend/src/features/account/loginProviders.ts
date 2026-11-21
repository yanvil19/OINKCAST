// How each login provider's name is written for players.
const PROVIDER_NAMES: Record<string, string> = {
  google: "Google",
  discord: "Discord",
};

/** "Google", "Discord" or "Google and Discord", from the ids in `/api/me`'s `login_providers`. */
export function describeLoginProviders(providerIds: string[]): string {
  const names = providerIds.map((providerId) => PROVIDER_NAMES[providerId] ?? providerId);
  if (names.length === 0) {
    return "another login";
  }
  return names.join(" and ");
}
