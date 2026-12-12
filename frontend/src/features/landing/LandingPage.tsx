import { useQuery } from "@tanstack/react-query";

import type { CountryOnline } from "../../api/landing";
import { fetchLandingStats } from "../../api/landing";
import { ButtonLink } from "../../components/Button";
import { Card } from "../../components/Card";
import { CoinIcon } from "../../components/CoinIcon";
import { countWithWord } from "../../components/describeCount";
import { IsometricPiggy } from "./IsometricPiggy";
import { useEasedNumber } from "./useEasedNumber";
import { useLitPixels } from "./litPixels";
import { MapPixelSample, WorldMap } from "./WorldMap";

const LANDING_STATS_QUERY_KEY = ["landing"];
// The server counts the numbers once every 10 seconds for everyone (BACKEND.md section 4,
// "Landing"), so asking more often wouldn't show anything new. TanStack Query stops asking
// while the tab is hidden.
const LANDING_STATS_REFRESH_MILLISECONDS = 10_000;
const NO_COUNTRIES: CountryOnline[] = [];

/**
 * The landing page for visitors at "/" (FRONTEND.md section 3, "Landing page"): the coins in
 * every piggy bank above a big isometric piggy, the pixel world map of players online, then
 * about Oinkcast and its developer.
 */
export function LandingPage() {
  const landingStats = useQuery({
    queryKey: LANDING_STATS_QUERY_KEY,
    queryFn: fetchLandingStats,
    refetchInterval: LANDING_STATS_REFRESH_MILLISECONDS,
  });

  return (
    <div className="space-y-16 sm:space-y-24">
      <section className="flex flex-col items-center gap-10 text-center">
        <h1 className="sr-only">Welcome to Oinkcast</h1>
        <div className="space-y-2">
          {landingStats.data ? (
            <CoinTotal totalCoins={landingStats.data.total_coins} />
          ) : (
            <p className="font-pixel text-5xl text-ink-faint sm:text-6xl">...</p>
          )}
          <p className="mono-label text-ink-faint">Coins in every piggy bank</p>
        </div>
        <IsometricPiggy />
      </section>

      <PlayersOnline
        playersOnline={landingStats.data?.players_online ?? 0}
        countries={landingStats.data?.countries ?? NO_COUNTRIES}
      />

      <div className="grid gap-6 md:grid-cols-2">
        <AboutOinkcast />
        <AboutTheDeveloper />
      </div>
    </div>
  );
}

type CoinTotalProps = {
  totalCoins: number;
};

function CoinTotal({ totalCoins }: CoinTotalProps) {
  const shownCoins = useEasedNumber(totalCoins);

  return (
    <p className="flex items-center justify-center gap-3 font-pixel text-5xl text-ink sm:text-6xl">
      <CoinIcon coin={null} size="medium" />
      {/* Screen readers get the real total, not every number on the way there. */}
      <span aria-hidden="true">{shownCoins.toLocaleString("en")}</span>
      <span className="sr-only">{countWithWord(totalCoins, ["coin", "coins"])}</span>
    </p>
  );
}

type PlayersOnlineProps = {
  playersOnline: number;
  countries: readonly CountryOnline[];
};

function PlayersOnline({ playersOnline, countries }: PlayersOnlineProps) {
  const litPixels = useLitPixels(countries);
  const playersText = countWithWord(playersOnline, ["player", "players"]);
  const countriesText = countWithWord(countries.length, ["country", "countries"]);

  return (
    <section className="space-y-6">
      <div className="space-y-2 text-center">
        <p className="mono-label text-ink-faint">Online now</p>
        <h2 className="text-2xl">{playersText} online</h2>
      </div>

      <WorldMap litPixels={litPixels} label={`World map: ${playersText} online in ${countriesText}`} />

      <div className="space-y-3">
        <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-ink-soft">
          <li className="flex items-center gap-2">
            <MapPixelSample isLit={false} />
            Nobody online
          </li>
          <li className="flex items-center gap-2">
            <MapPixelSample isLit />A player online now
          </li>
        </ul>
        <p className="mx-auto max-w-prose text-center text-sm text-ink-faint">
          Each player online lights up a random pixel of the country they chose to share. The map never shows
          who they are or where exactly they are.
        </p>
      </div>
    </section>
  );
}

function AboutOinkcast() {
  return (
    <Card className="space-y-4">
      <h2 className="text-2xl">About Oinkcast</h2>
      <p className="text-ink-soft">
        Oinkcast is a free-to-play prediction game. Make a room with your friends, ask fun questions about
        anything, and pick an answer with free pixel coins. When the answer is known, the players who picked
        the correct answer share the coin pool.
      </p>
      <p className="text-ink-soft">
        Everyone gets free coins every day. They are game points only: they can't be bought or cashed out.
      </p>
      <div className="flex flex-wrap gap-3">
        <ButtonLink to="/signup" variant="success">Make an account</ButtonLink>
        <ButtonLink to="/login" variant="secondary">
          I already have an account
        </ButtonLink>
      </div>
    </Card>
  );
}

function AboutTheDeveloper() {
  return (
    <Card className="space-y-4">
      <h2 className="text-2xl">About the developer</h2>
      <p className="text-ink-soft">I am still a student, please bear with me. Thank you so much! :&gt;</p>
    </Card>
  );
}
