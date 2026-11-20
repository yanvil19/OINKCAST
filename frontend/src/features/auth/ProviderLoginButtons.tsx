import { startProviderLogin } from "../../api/auth";
import { Button } from "../../components/Button";

const PROVIDER_NAMES: Record<string, string> = {
  google: "Google",
  discord: "Discord",
};

type Props = {
  /** Provider ids from /api/config, e.g. ["discord", "google"]. */
  providers: string[];
};

/** "Continue with Google" and "Continue with Discord", for the providers the server has keys for. */
export function ProviderLoginButtons({ providers }: Props) {
  if (providers.length === 0) {
    return null;
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        {providers.map((provider) => (
          <Button
            key={provider}
            variant="secondary"
            className="w-full"
            onClick={() => startProviderLogin(provider)}
          >
            Continue with {PROVIDER_NAMES[provider] ?? provider}
          </Button>
        ))}
      </div>

      <div className="flex items-center gap-4">
        <span className="h-px flex-1 bg-line" aria-hidden="true" />
        <span className="mono-label text-ink-faint">or use your email</span>
        <span className="h-px flex-1 bg-line" aria-hidden="true" />
      </div>
    </div>
  );
}
