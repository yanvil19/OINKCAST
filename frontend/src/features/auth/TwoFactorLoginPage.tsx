import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router";

import { logInWithTwoFactorCode, logOut } from "../../api/auth";
import { Button } from "../../components/Button";
import { CardPage } from "../../components/CardPage";
import { Notice } from "../../components/Notice";
import { TextButton } from "../../components/TextButton";
import { ME_QUERY_KEY, useMe } from "../../hooks/useMe";
import { landingPathFor } from "./landingPath";
import { describeLoginError } from "./loginMessages";
import { PENDING_LOGIN_STEP_QUERY_KEY, TWO_FACTOR_LOGIN_STEP, usePendingLoginStep } from "./pendingLoginStep";
import { TwoFactorCodeField } from "./TwoFactorCodeField";

/**
 * The 2FA step of a login at /login/2fa (FRONTEND.md section 5): accounts with 2FA (admins)
 * type a code from their authenticator app, or a recovery code, after their password.
 */
export function TwoFactorLoginPage() {
  const me = useMe();
  const loginStep = usePendingLoginStep();

  // Done: logged in.
  if (me.data) {
    return <Navigate to={landingPathFor(me.data)} replace />;
  }

  if (me.isPending || loginStep.isPending) {
    return null;
  }

  // Nobody typed a password first, or the step timed out (allauth waits about 15 minutes).
  if (loginStep.data !== TWO_FACTOR_LOGIN_STEP) {
    return <Navigate to="/login" replace />;
  }

  return (
    <CardPage label="Two-factor login" heading="Enter your code" footer={<SwitchAccount />}>
      <TwoFactorLoginForm />
    </CardPage>
  );
}

function TwoFactorLoginForm() {
  const queryClient = useQueryClient();
  const [code, setCode] = useState("");

  const login = useMutation({
    mutationFn: logInWithTwoFactorCode,
    onSuccess: async () => {
      // There's no login step left. Forget the old answer, so it never sends anyone back here.
      queryClient.removeQueries({ queryKey: PENDING_LOGIN_STEP_QUERY_KEY });
      // Ask the server who is logged in now: the page then sends them to their landing page.
      await queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    login.mutate(code);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <p className="text-ink-soft">
        Open your authenticator app and type the 6-digit code for Oinkcast. Lost your phone? Type one of your
        recovery codes instead.
      </p>

      <TwoFactorCodeField
        label="Code"
        name="code"
        required
        value={code}
        onChange={(event) => setCode(event.target.value)}
      />

      {login.error && <Notice tone="error">{describeLoginError(login.error)}</Notice>}

      <Button type="submit" className="w-full" disabled={login.isPending}>
        {login.isPending ? "Checking..." : "Log in"}
      </Button>
    </form>
  );
}

/**
 * "Log in with another account". allauth remembers the half-done login in this browser, and the
 * login page sends players back here while it does, so end it first.
 */
function SwitchAccount() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const switchAccount = useMutation({
    mutationFn: logOut,
    onSuccess: async () => {
      queryClient.setQueryData(PENDING_LOGIN_STEP_QUERY_KEY, null);
      await navigate("/login", { replace: true });
    },
  });

  return (
    <>
      Not your account?{" "}
      <TextButton onClick={() => switchAccount.mutate()} disabled={switchAccount.isPending}>
        Log in with another account
      </TextButton>
    </>
  );
}
