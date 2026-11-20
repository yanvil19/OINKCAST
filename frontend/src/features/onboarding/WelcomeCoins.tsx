import { ButtonLink } from "../../components/Button";
import { PiggyFace } from "../../components/PiggyFace";
import { PixelArt } from "../../components/PixelArt";

// The default coin (STYLES.md section 8): Lemon face, a Peach ring, a Coin Ink outline.
// "o" outline, "l" Lemon, "p" Peach, "." see-through.
const DEFAULT_COIN_PIXELS = [
  "..oooooo..",
  ".ollllllo.",
  "ollppppllo",
  "olpllllplo",
  "olpllllplo",
  "olpllllplo",
  "olpllllplo",
  "ollppppllo",
  ".ollllllo.",
  "..oooooo..",
];
const DEFAULT_COIN_COLORS = { o: "fill-coin-ink", l: "fill-lemon", p: "fill-peach" };

const COIN_SCALE = 3;
const PIGGY_SCALE = 8;

// Three coins drop one after another (the drop itself is `animate-coin-drop` in index.css).
const COIN_DROP_DELAYS_MS = [0, 250, 500];
// A coin reaches the piggy 70% into its 900ms drop. The piggy bounces once per coin from then.
const FIRST_COIN_LANDS_MS = 630;

type Props = {
  welcomeCoins: number;
  /** Where "Continue" goes: the player's landing page. */
  continuePath: string;
};

/** Shown once, right after the first welcome step: the welcome coins bounce into the piggy. */
export function WelcomeCoins({ welcomeCoins, continuePath }: Props) {
  return (
    <section className="mx-auto max-w-md space-y-8 text-center">
      <CoinsIntoPiggy />

      <div className="space-y-4">
        <p className="mono-label text-ink-faint">You're all set</p>
        <h1>You got {welcomeCoins} welcome coins!</h1>
        <p className="text-ink-soft">They're in your piggy bank. Use them to make picks in rooms.</p>
      </div>

      <ButtonLink to={continuePath} replace className="w-full">
        Continue
      </ButtonLink>
    </section>
  );
}

/**
 * Coins dropping into the pixel piggy, which bounces as each one lands (STYLES.md section 10).
 * With reduced motion, only the piggy shows, standing still.
 */
function CoinsIntoPiggy() {
  return (
    <div aria-hidden="true" className="relative mx-auto flex h-52 w-40 items-end justify-center">
      {COIN_DROP_DELAYS_MS.map((delayMs) => (
        <div
          key={delayMs}
          className="absolute inset-x-0 top-0 flex justify-center motion-safe:animate-coin-drop motion-reduce:hidden"
          style={{ animationDelay: `${delayMs}ms` }}
        >
          <PixelArt pixels={DEFAULT_COIN_PIXELS} colors={DEFAULT_COIN_COLORS} scale={COIN_SCALE} />
        </div>
      ))}

      {/* `relative` puts the piggy in front of the coins, so they drop in behind its head. */}
      <div
        className="relative text-ink motion-safe:animate-piggy-bounce"
        style={{ animationDelay: `${FIRST_COIN_LANDS_MS}ms` }}
      >
        <PiggyFace scale={PIGGY_SCALE} className="block" />
      </div>
    </div>
  );
}
