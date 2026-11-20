import { useId, type ComponentProps } from "react";

import { LockIcon } from "../../components/Icons";
import { TextInput } from "../../components/TextInput";

type Props = Omit<ComponentProps<typeof TextInput>, "icon" | "type" | "autoComplete" | "aria-describedby">;

/**
 * A field for picking a new password, with the password rules under it. The rules are the
 * server's (at least 8 characters, not too common, not only numbers, not like the email): the
 * page shows the server's message when one fails.
 */
export function NewPasswordField(props: Props) {
  const rulesHintId = useId();

  return (
    <div className="space-y-2">
      <TextInput
        icon={<LockIcon />}
        type="password"
        autoComplete="new-password"
        aria-describedby={rulesHintId}
        {...props}
      />
      <p id={rulesHintId} className="text-sm text-ink-faint">
        At least 8 characters, and not only numbers.
      </p>
    </div>
  );
}
