import { Outlet, ScrollRestoration } from "react-router";

import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

/** The frame around every page: top bar, the page itself, and the footer. */
export function AppLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:py-16">
        <Outlet />
      </main>
      <SiteFooter />
      {/* Start each new page at the top, and go back to the old scroll spot on "Back". */}
      <ScrollRestoration />
    </div>
  );
}
