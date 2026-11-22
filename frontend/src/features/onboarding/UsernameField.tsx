import { useQuery } from "@tanstack/react-query";
import { useId } from "react";

import { checkUsername } from "../../api/onboarding";
import { UserIcon } from "../../components/Icons";
import { TextInput } from "../../components/TextInput";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";

// The server's rules (BACKEND.md section 5), shown before the player types.
const USERNAME_RULES_HINT = "3 to 20 letters, numbers or _.";
const CHECKING_HINT = "Checking...";

// Ask the server only after the player stops typing for this long.
const CHECK_DELAY_MS = 400;
// A name that was free a moment ago is very likely still free.
const CHECK_RESULT_FRESH_MS = 30_000;

type Props = {
  value: string;
  onChange: (username: string) => void;
  /** "Username" in the welcome step, "New username" in the account settings. */
  label?: string;
  /**
   * Ask the server "is it free?" while typing. The check needs a login, so the sign-up form
   * turns it off and only shows the rules.
   */
  shouldCheckAvailability?: boolean;
};

/**
 * The username field of the sign-up form, the welcome step and the account settings, with a
 * live "is it free?" hint under it once a logged-in player stops typing (FRONTEND.md section
 * 5). The hint is only a guide: the server checks the name again when the form is sent.
 */
export function UsernameField({
  value,
  onChange,
  label = "Username",
  shouldCheckAvailability = true,
}: Props) {
  const hintId = useId();
  const typedUsername = value.trim();
  const usernameToCheck = useDebouncedValue(typedUsername, CHECK_DELAY_MS);

  const usernameCheck = useQuery({
    queryKey: ["username-check", usernameToCheck],
    queryFn: () => checkUsername(usernameToCheck),
    enabled: shouldCheckAvailability && usernameToCheck !== "",
    staleTime: CHECK_RESULT_FRESH_MS,
  });

  let hint = USERNAME_RULES_HINT;
  const isStillTyping = typedUsername !== usernameToCheck;
  if (!shouldCheckAvailability || typedUsername === "") {
    hint = USERNAME_RULES_HINT;
  } else if (isStillTyping || usernameCheck.isPending) {
    hint = CHECKING_HINT;
  } else if (usernameCheck.data) {
    // The server's own words, e.g. "That name is free!" or "That username is taken. Try another one!".
    hint = usernameCheck.data.message;
  }
  // When the check itself fails (e.g. too many checks), the rules stay as the hint.

  return (
    <div className="space-y-2">
      <TextInput
        label={label}
        icon={<UserIcon />}
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
        aria-describedby={hintId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {/* Read out by screen readers when it changes, without moving their focus. */}
      <p id={hintId} aria-live="polite" className="text-sm text-ink-faint">
        {hint}
      </p>
    </div>
  );
}
