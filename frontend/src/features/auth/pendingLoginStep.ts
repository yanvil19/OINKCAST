import { useQuery, type QueryClient } from "@tanstack/react-query";

import { fetchPendingLoginStep } from "../../api/auth";

export const PENDING_LOGIN_STEP_QUERY_KEY = ["pending-login-step"];

// allauth's id for the 2FA step of a login.
export const TWO_FACTOR_LOGIN_STEP = "mfa_authenticate";

/** The login step allauth is waiting for in this browser, e.g. the 2FA code after the password. */
export function usePendingLoginStep() {
  return useQuery({ queryKey: PENDING_LOGIN_STEP_QUERY_KEY, queryFn: fetchPendingLoginStep });
}

/**
 * Note that the password was right and the 2FA step comes next, before going to /login/2fa.
 * Otherwise that page could read an older "no login step" answer and send the player back.
 */
export function rememberTwoFactorStepIsNext(queryClient: QueryClient): void {
  queryClient.setQueryData(PENDING_LOGIN_STEP_QUERY_KEY, TWO_FACTOR_LOGIN_STEP);
}
