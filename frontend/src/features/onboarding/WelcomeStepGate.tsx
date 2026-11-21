import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";

import { useMe } from "../../hooks/useMe";

// The welcome step itself, and the legal pages: players can read the Terms before accepting them.
const PATHS_OPEN_BEFORE_WELCOME_STEP = new Set(["/welcome", "/terms", "/privacy", "/rules", "/help"]);

// The pages links in emails open: their key works only once or for a short time, so it must
// not get lost in a redirect. And invite links, which remember their code before sending the
// player to the welcome step themselves (JoinPage).
const LINK_PATH_STARTS = ["/verify-email/", "/reset-password/", "/join/"];

type Props = {
  children: ReactNode;
};

/**
 * Sends logged-in players who haven't finished the welcome step to /welcome, from every page
 * except the legal pages and the pages links in emails and invites open (FRONTEND.md
 * section 5). Only a convenience: the server refuses to let them play until it's done.
 */
export function WelcomeStepGate({ children }: Props) {
  const me = useMe();
  const { pathname } = useLocation();

  const needsWelcomeStep = me.data?.onboarding.needs_onboarding === true;
  if (needsWelcomeStep && !isOpenBeforeWelcomeStep(pathname)) {
    return <Navigate to="/welcome" replace />;
  }

  return children;
}

function isOpenBeforeWelcomeStep(pathname: string): boolean {
  if (PATHS_OPEN_BEFORE_WELCOME_STEP.has(pathname)) {
    return true;
  }
  return LINK_PATH_STARTS.some((pathStart) => pathname.startsWith(pathStart));
}
