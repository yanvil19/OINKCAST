import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { describeApiError } from "../../api/client";
import type { Me } from "../../api/me";
import {
  confirmWithEmailedCode,
  confirmWithPassword,
  confirmWithTwoFactorCode,
  emailConfirmationCode,
} from "../../api/reauthentication";
import { Button } from "../../components/Button";
import { LockIcon, MailIcon } from "../../components/Icons";
import { Notice } from "../../components/Notice";
import { TextInput } from "../../components/TextInput";
import { describeLoginError } from "../auth/loginMessages";
import { TwoFactorCodeField } from "../auth/TwoFactorCodeField";

type ConfirmMethod = "password" | "app_code" | "emailed_code";

type Props = {
  me: Me;
  onConfirmed: () => void;
  onCancel: () => void;
};

/**
 * "Confirm it's you" before changing how the player logs in (allauth's reauthentication,
 * SECURITY.md section 22). Email accounts type their password. Google and Discord accounts
 * have no password: they type a code from their authenticator app if they have 2FA, or a code
 * emailed to them.
 */
export function ConfirmItsYou({ me, onConfirmed, onCancel }: Props) {
  const method = pickConfirmMethod(me);
  const [answer, setAnswer] = useState("");

  const emailCode = useMutation({ mutationFn: () => emailConfirmationCode(me.email) });
  const confirmation = useMutation({
    mutationFn: (typedAnswer: string) => confirmWithMethod(method, typedAnswer),
    onSuccess: onConfirmed,
  });

  if (method === "emailed_code" && !emailCode.isSuccess) {
    return (
      <div className="space-y-4">
        <h2 className="text-xl">Confirm it's you</h2>
        <p className="text-ink-soft">
          For your safety, we'll email a code to <span className="font-medium text-ink">{me.email}</span>{" "}
          before you change how you log in.
        </p>
        {emailCode.error && <Notice tone="error">{describeApiError(emailCode.error)}</Notice>}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button className="sm:flex-1" onClick={() => emailCode.mutate()} disabled={emailCode.isPending}>
            {emailCode.isPending ? "Sending..." : "Email me a code"}
          </Button>
          <Button variant="secondary" className="sm:flex-1" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    confirmation.mutate(answer);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h2 className="text-xl">Confirm it's you</h2>
      <p className="text-ink-soft">{describeMethod(method, me.email)}</p>

      <AnswerField method={method} value={answer} onChange={setAnswer} />

      {confirmation.error && <Notice tone="error">{describeLoginError(confirmation.error)}</Notice>}

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button type="submit" className="sm:flex-1" disabled={confirmation.isPending}>
          {confirmation.isPending ? "Checking..." : "Confirm"}
        </Button>
        <Button variant="secondary" className="sm:flex-1" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

type AnswerFieldProps = {
  method: ConfirmMethod;
  value: string;
  onChange: (value: string) => void;
};

function AnswerField({ method, value, onChange }: AnswerFieldProps) {
  if (method === "password") {
    return (
      <TextInput
        label="Password"
        icon={<LockIcon />}
        type="password"
        name="password"
        autoComplete="current-password"
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }

  if (method === "app_code") {
    return (
      <TwoFactorCodeField
        label="Code from the app"
        name="code"
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }

  // Emailed codes have letters too, so no number keyboard.
  return (
    <TextInput
      label="Code from the email"
      icon={<MailIcon />}
      type="text"
      name="code"
      autoComplete="one-time-code"
      autoCapitalize="characters"
      required
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

function pickConfirmMethod(me: Me): ConfirmMethod {
  if (me.has_password) {
    return "password";
  }
  if (me.has_two_factor) {
    return "app_code";
  }
  return "emailed_code";
}

function describeMethod(method: ConfirmMethod, email: string): string {
  if (method === "password") {
    return "For your safety, type your password again before you change how you log in.";
  }
  if (method === "app_code") {
    return "For your safety, type the code from your authenticator app before you change how you log in.";
  }
  return `We emailed a code to ${email}. Type it here. It can take a minute to arrive.`;
}

async function confirmWithMethod(method: ConfirmMethod, answer: string): Promise<void> {
  if (method === "password") {
    await confirmWithPassword(answer);
    return;
  }
  if (method === "app_code") {
    await confirmWithTwoFactorCode(answer);
    return;
  }
  await confirmWithEmailedCode(answer);
}
