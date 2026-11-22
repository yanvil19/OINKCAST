import { useSiteConfig } from "../hooks/useSiteConfig";
import { ClockIcon } from "./Icons";

/**
 * The banner at the top of every page while the Super Admin has maintenance mode on
 * (FRONTEND.md section 14). It says what's paused (the server refuses those actions), then the
 * Super Admin's own message, if they wrote one.
 */
export function MaintenanceBanner() {
  const siteConfig = useSiteConfig();

  if (!siteConfig.data?.maintenance_mode) {
    return null;
  }

  const superAdminMessage = siteConfig.data.maintenance_message.trim();

  return (
    <div role="status" className="bg-peach text-on-pastel">
      <div className="mx-auto flex w-full max-w-5xl items-start gap-3 px-4 py-3 text-sm">
        {/* Lines the icon up with the first line of text. */}
        <span className="mt-0.5 shrink-0">
          <ClockIcon />
        </span>
        <p>
          <strong className="font-semibold">Piggy is tidying up.</strong> Picks, gifts, new rooms and new
          predictions are paused for a little while.
          {superAdminMessage !== "" && ` ${superAdminMessage}`}
        </p>
      </div>
    </div>
  );
}
