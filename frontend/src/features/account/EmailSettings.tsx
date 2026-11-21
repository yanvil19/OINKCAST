import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { fetchEmailAddresses, requestEmailChange } from "../../api/account";
import { describeApiError } from "../../api/client";
import type { Me } from "../../api/me";
import { Button } from "../../components/Button";
import { MailIcon } from "../../components/Icons";
import { Notice } from "../../components/Notice";
import { TextInput } from "../../components/TextInput";
import { ConfirmItsYou } from "./ConfirmItsYou";
import { useConfirmedMutation } from "./useConfirmedMutation";

const EMAIL_ADDRESSES_QUERY_KEY = ["email-addresses"];

type Props = {
  me: Me;
};

/**
 * Change the email (FRONTEND.md section 6): enter the new one, confirm it's you, then open the
 * link allauth emails to it. The email only changes after the link is opened, and the old
 * address gets a notice.
 */
export function EmailSettings({ me }: Props) {
  const queryClient = useQueryClient();
  const [newEmail, setNewEmail] = useState("");
  const emailAddresses = useQuery({ queryKey: EMAIL_ADDRESSES_QUERY_KEY, queryFn: fetchEmailAddresses });

  const emailChange = useConfirmedMutation({
    mutationFn: requestEmailChange,
    onSuccess: (addresses) => {
      queryClient.setQueryData(EMAIL_ADDRESSES_QUERY_KEY, addresses);
      setNewEmail("");
    },
  });

  if (emailChange.needsConfirmation) {
    return <ConfirmItsYou me={me} onConfirmed={emailChange.retry} onCancel={emailChange.cancel} />;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    emailChange.mutate(newEmail.trim());
  }

  // A new address that's waiting for its link to be opened.
  const waitingAddress = emailAddresses.data?.find((address) => !address.primary && !address.verified);

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h2 className="text-xl">Email</h2>
      <p className="text-ink-soft">
        Your email is <span className="font-medium break-all text-ink">{me.email}</span>. Only you can see it.
      </p>

      {waitingAddress && (
        <Notice tone="info">
          Check your new inbox to confirm {waitingAddress.email}. Your email changes when you open the link.
        </Notice>
      )}

      <TextInput
        label="New email"
        icon={<MailIcon />}
        type="email"
        name="email"
        autoComplete="email"
        required
        value={newEmail}
        onChange={(event) => setNewEmail(event.target.value)}
      />

      {emailChange.error && <Notice tone="error">{describeApiError(emailChange.error)}</Notice>}

      <Button type="submit" disabled={emailChange.isPending}>
        {emailChange.isPending ? "Sending..." : "Change email"}
      </Button>
    </form>
  );
}
