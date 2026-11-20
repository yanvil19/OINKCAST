import type { ComponentProps } from "react";

import { ShieldIcon } from "../../components/Icons";
import { TextInput } from "../../components/TextInput";

type Props = Omit<ComponentProps<typeof TextInput>, "icon" | "type" | "inputMode" | "autoComplete">;

/**
 * A field for a code from the authenticator app (6 digits) or a recovery code (8 digits).
 * Phones show the number keyboard, and can offer a code they just received.
 */
export function TwoFactorCodeField(props: Props) {
  return (
    <TextInput
      icon={<ShieldIcon />}
      type="text"
      inputMode="numeric"
      autoComplete="one-time-code"
      {...props}
    />
  );
}
