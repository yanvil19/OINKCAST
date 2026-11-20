import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";

import { useMe } from "../../hooks/useMe";

// The welcome step itself, and the legal pages: players can read the Terms before accepting them.
const PATHS_OPEN_BEFORE_WELCOME_STEP = new Set(["/welcome", "/terms", "/privacy", "/rules", "/help"]);

type Props = {
  children: ReactNode;
};

/**
 * Sends logged-in players who haven't finished the welcome step to /welcome, from every page
 * except the legal pages (FRONTEND.md section 5). Only a convenience: the server refuses to let
 * them play until it's done.
 */
export function WelcomeStepGate({ children }: Props) {
  const me = useMe();
  const { pathname } = useLocation();

  const needsWelcomeStep = me.data?.onboarding.needs_onboarding === true;
  if (needsWelcomeStep && !PATHS_OPEN_BEFORE_WELCOME_STEP.has(pathname)) {
    return <Navigate to="/welcome" replace />;
  }

  return children;
}
