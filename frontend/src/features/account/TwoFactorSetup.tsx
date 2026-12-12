import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { describeApiError } from "../../api/client";
import type { Me } from "../../api/me";
import {
  fetchRecoveryCodes,
  startAuthenticatorAppSetup,
  turnOnTwoFactor,
  type AuthenticatorAppSetup,
} from "../../api/twoFactor";
import { Button } from "../../components/Button";
import { Notice } from "../../components/Notice";
import { QrCode } from "../../components/QrCode";
import { describeLoginError } from "../auth/loginMessages";
import { TwoFactorCodeField } from "../auth/TwoFactorCodeField";
import { ConfirmItsYou } from "./ConfirmItsYou";
import { useConfirmedMutation } from "./useConfirmedMutation";

// Screen pixels per QR square: about 200px wide, small enough for a phone screen.
const QR_CODE_SCALE = 5;
const SECRET_GROUP_LENGTH = 4;

type Step = "intro" | "confirming" | "scanning";

type Props = {
  me: Me;
  /** 2FA is on. Gets the new recovery codes, to show them once. */
  onTurnedOn: (recoveryCodes: string[]) => void;
};

/**
 * Setting up 2FA: confirm it's you, scan the QR code with an authenticator app, then type the
 * first code it shows (FRONTEND.md section 20).
 *
 * "Confirm it's you" comes first: allauth only turns 2FA on within 5 minutes of it (logging in
 * doesn't count). Asked at the end instead, the code from the app could be too old by then.
 */
export function TwoFactorSetup({ me, onTurnedOn }: Props) {
  const [step, setStep] = useState<Step>("intro");
  const appSetup = useMutation({ mutationFn: startAuthenticatorAppSetup });

  function startScanning() {
    setStep("scanning");
    appSetup.mutate();
  }

  if (step === "confirming") {
    return <ConfirmItsYou me={me} onConfirmed={startScanning} onCancel={() => setStep("intro")} />;
  }

  if (step === "scanning" && appSetup.data) {
    return <AuthenticatorAppStep me={me} setup={appSetup.data} onTurnedOn={onTurnedOn} />;
  }

  if (step === "scanning" && appSetup.error) {
    return (
      <div className="space-y-4">
        <Notice tone="error">{describeApiError(appSetup.error)}</Notice>
        <Button className="w-full" onClick={() => appSetup.mutate()}>
          Try again
        </Button>
      </div>
    );
  }

  if (step === "scanning") {
    return <p className="text-ink-soft">Making your QR code...</p>;
  }

  return (
    <div className="space-y-6">
      <p className="text-ink-soft">
        Admins log in with a code from an authenticator app as well as their password, so a stolen password
        alone can't open the admin area.
      </p>
      <p className="text-ink-soft">
        You need an authenticator app on your phone, like Google Authenticator, Microsoft Authenticator or
        1Password.
      </p>
      <Button variant="success" className="w-full" onClick={() => setStep("confirming")}>
        Set up 2FA
      </Button>
    </div>
  );
}

type AuthenticatorAppStepProps = {
  me: Me;
  setup: AuthenticatorAppSetup;
  onTurnedOn: (recoveryCodes: string[]) => void;
};

/** Scan the QR code (or type the key), then type the first code from the app. */
function AuthenticatorAppStep({ me, setup, onTurnedOn }: AuthenticatorAppStepProps) {
  const [code, setCode] = useState("");

  const turnOn = useConfirmedMutation({
    mutationFn: async (firstCode: string) => {
      await turnOnTwoFactor(firstCode);
      // allauth made the recovery codes when 2FA turned on. Show them once, right away.
      return fetchRecoveryCodes();
    },
    onSuccess: onTurnedOn,
  });

  // Took more than 5 minutes since confirming: confirm again, then turn 2FA on with the same code.
  if (turnOn.needsConfirmation) {
    return <ConfirmItsYou me={me} onConfirmed={turnOn.retry} onCancel={turnOn.cancel} />;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    turnOn.mutate(code);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-4">
        <p className="mono-label text-ink-faint">Step 1</p>
        <p className="text-ink-soft">Open your authenticator app, add an account, and scan this QR code.</p>
        <div className="flex justify-center">
          <QrCode text={setup.setupUrl} scale={QR_CODE_SCALE} />
        </div>
        <p className="text-sm text-ink-soft">Can't scan it? Type this key in the app instead:</p>
        <p className="font-mono text-ink">{groupForReading(setup.secret)}</p>
      </div>

      <div className="space-y-4">
        <p className="mono-label text-ink-faint">Step 2</p>
        <p className="text-ink-soft">Type the 6-digit code the app shows for Oinkcast.</p>
        <TwoFactorCodeField
          label="Code from the app"
          name="code"
          required
          value={code}
          onChange={(event) => setCode(event.target.value)}
        />
      </div>

      {turnOn.error && <Notice tone="error">{describeLoginError(turnOn.error)}</Notice>}

      <Button type="submit" variant="success" className="w-full" disabled={turnOn.isPending}>
        {turnOn.isPending ? "Turning on..." : "Turn on 2FA"}
      </Button>
    </form>
  );
}

/** "ABCDEFGH" as "ABCD EFGH": easier to type in by hand. Authenticator apps ignore the spaces. */
function groupForReading(secret: string): string {
  const groups: string[] = [];
  for (let start = 0; start < secret.length; start += SECRET_GROUP_LENGTH) {
    groups.push(secret.slice(start, start + SECRET_GROUP_LENGTH));
  }
  return groups.join(" ");
}
