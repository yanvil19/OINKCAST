import { Outlet, ScrollRestoration } from "react-router";

import { PresenceHeartbeat } from "../features/landing/PresenceHeartbeat";
import { WelcomeStepGate } from "../features/onboarding/WelcomeStepGate";
import { ThemePaintCursor } from "../features/theme/ThemePaintCursor";
import { MaintenanceBanner } from "./MaintenanceBanner";
import { PixelBackground } from "./PixelBackground";
import { ServerWakeUpLoader } from "./ServerWakeUpLoader";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

/** The frame around every page: top bar, the page itself, and the footer. */
export function AppLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      {/* Full width with its own background, so the theme paint covers the whole middle
          of the page, not only the centered column (themePaint.ts). Clipped sideways, so a
          prediction card swinging out past the screen's edge can't make the page wider (PredictionDeck). */}
      <main data-theme-paint-part="main" className="relative isolate flex-1 overflow-x-clip bg-page">
        <PixelBackground />
        <MaintenanceBanner />
        <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:py-16">
          <WelcomeStepGate>
            <Outlet />
          </WelcomeStepGate>
        </div>
      </main>
      <SiteFooter />
      <ServerWakeUpLoader />
      {/* Logged-in players count as online on the landing page's world map while a page is open. */}
      <PresenceHeartbeat />
      <ThemePaintCursor />
      {/* Start each new page at the top, and go back to the old scroll spot on "Back". */}
      <ScrollRestoration />
    </div>
  );
}
