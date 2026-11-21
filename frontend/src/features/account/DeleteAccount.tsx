import { hashKey, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";

import { deleteMyAccount } from "../../api/account";
import { describeApiError } from "../../api/client";
import type { Me } from "../../api/me";
import { Button } from "../../components/Button";
import { UserIcon } from "../../components/Icons";
import { Modal } from "../../components/Modal";
import { Notice } from "../../components/Notice";
import { TextInput } from "../../components/TextInput";
import { ME_QUERY_KEY } from "../../hooks/useMe";
import { ConfirmItsYou } from "./ConfirmItsYou";
import { useConfirmedMutation } from "./useConfirmedMutation";

/** What the home page shows after an account is deleted (FRONTEND.md section 6). */
type AccountClosedState = {
  accountClosed: true;
};

type Props = {
  me: Me;
};

/**
 * The danger zone (FRONTEND.md section 6): delete my account after typing my username. The
 * server asks for "confirm it's you" when the last login was over 5 minutes ago.
 */
export function DeleteAccount({ me }: Props) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  return (
    <div className="space-y-4">
      {/* Rose marks the danger zone (STYLES.md section 2, "Dangerous action"). */}
      <p className="inline-flex rounded-full bg-rose px-3 py-1 mono-label text-on-pastel">Danger zone</p>
      <h2 className="text-xl">Delete account</h2>
      <p className="text-ink-soft">
        Your personal data is removed, rooms you own are deleted and their open predictions are refunded, and
        your coins are gone. This can't be undone.
      </p>
      <Button variant="danger" onClick={() => setIsDialogOpen(true)}>
        Delete my account
      </Button>

      {isDialogOpen && <DeleteAccountDialog me={me} onClose={() => setIsDialogOpen(false)} />}
    </div>
  );
}

type DialogProps = {
  me: Me;
  onClose: () => void;
};

function DeleteAccountDialog({ me, onClose }: DialogProps) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [typedUsername, setTypedUsername] = useState("");

  const deletion = useConfirmedMutation({
    mutationFn: deleteMyAccount,
    onSuccess: async () => {
      // Leave this page first: it's for logged-in players only, and would send the player
      // to /login as soon as nobody is logged in. `flushSync` shows the home page right away,
      // instead of in a transition that the logged-out update below could overtake.
      const state: AccountClosedState = { accountClosed: true };
      await navigate("/", { replace: true, state, flushSync: true });

      // The server already logged this browser out. Forget everything saved for the old
      // player, like logging out does (HeaderAccount).
      queryClient.setQueryData(ME_QUERY_KEY, null);
      const meQueryHash = hashKey(ME_QUERY_KEY);
      queryClient.removeQueries({ predicate: (query) => query.queryHash !== meQueryHash });
    },
  });

  if (deletion.needsConfirmation) {
    return (
      <Modal title="Delete your account?" onClose={deletion.cancel}>
        <ConfirmItsYou me={me} onConfirmed={deletion.retry} onCancel={deletion.cancel} />
      </Modal>
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    deletion.mutate(typedUsername.trim());
  }

  const isUsernameTyped = typedUsername.trim() === me.username;

  return (
    <Modal title="Delete your account?" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-ink-soft">
          Type your username, <span className="font-medium text-ink">{me.username}</span>, to confirm.
        </p>
        <TextInput
          label="Your username"
          icon={<UserIcon />}
          name="confirm-username"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={typedUsername}
          onChange={(event) => setTypedUsername(event.target.value)}
        />
        {deletion.error && <Notice tone="error">{describeApiError(deletion.error)}</Notice>}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            type="submit"
            variant="danger"
            className="sm:flex-1"
            disabled={!isUsernameTyped || deletion.isPending}
          >
            {deletion.isPending ? "Deleting..." : "Delete my account"}
          </Button>
          <Button variant="secondary" className="sm:flex-1" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}
