import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { confirmWithTwoFactorCode } from "../../api/reauthentication";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { Notice } from "../../components/Notice";
import { ME_QUERY_KEY } from "../../hooks/useMe";
import { describeLoginError } from "../auth/loginMessages";
import { TwoFactorCodeField } from "../auth/TwoFactorCodeField";

/**
 * For an admin who has 2FA but didn't log in with it in this session (they just set it up):
 * a code from the app counts as logging in with 2FA, and opens the admin area for the rest of
 * the session (BACKEND.md section 5: "logged in (or re-logged in) with it").
 */
export function OpenAdminArea() {
  const queryClient = useQueryClient();
  const [code, setCode] = useState("");

  const confirmation = useMutation({
    mutationFn: confirmWithTwoFactorCode,
    // The server now says the admin session is ready, and the dashboard shows.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY }),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    confirmation.mutate(code);
  }

  return (
    <section className="max-w-md space-y-4">
      <Badge>Admin</Badge>
      <h1>Enter your code</h1>
      <p className="text-ink-soft">Type the code from your authenticator app to open the admin area.</p>

      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        <TwoFactorCodeField
          label="Code from the app"
          name="code"
          required
          value={code}
          onChange={(event) => setCode(event.target.value)}
        />
        {confirmation.error && <Notice tone="error">{describeLoginError(confirmation.error)}</Notice>}
        <Button type="submit" className="w-full" disabled={confirmation.isPending}>
          {confirmation.isPending ? "Checking..." : "Open the admin area"}
        </Button>
      </form>
    </section>
  );
}
