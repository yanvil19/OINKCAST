import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import {
  adjustCoins,
  banUser,
  deleteUser,
  resendVerificationEmail,
  resetUsername,
  sendPasswordResetEmail,
  unbanUser,
  type AdminUserDetail,
} from "../../api/adminUsers";
import { describeApiError } from "../../api/client";
import type { Me } from "../../api/me";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Modal } from "../../components/Modal";
import { Notice } from "../../components/Notice";
import { ConfirmItsYou } from "../account/ConfirmItsYou";
import { useConfirmedMutation } from "../account/useConfirmedMutation";
import { ADMIN_USERS_QUERY_KEY } from "./adminUserQueries";
import { parseCoinAdjustment } from "./coinAdjustment";
import { CoinAdjustmentFields } from "./CoinAdjustmentFields";
import { ReasonDialog } from "./ReasonDialog";

type DialogName = "ban" | "unban" | "adjust-coins" | "reset-username" | "delete";

type Props = {
  user: AdminUserDetail;
  me: Me;
};

/**
 * What an admin can do to a player (FRONTEND.md section 20). Each action asks for a reason; ban,
 * coin changes and delete are Rose and ask for the username too. The server checks every one.
 */
export function UserActions({ user, me }: Props) {
  const queryClient = useQueryClient();
  const [openDialog, setOpenDialog] = useState<DialogName | null>(null);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  const [coinAmountText, setCoinAmountText] = useState("");

  /** After an action: show the new facts, close the dialog and say what happened. */
  async function finishAction(message: string) {
    await queryClient.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEY });
    setOpenDialog(null);
    setDoneMessage(message);
  }

  function openActionDialog(dialogName: DialogName) {
    setDoneMessage(null);
    setOpenDialog(dialogName);
  }

  const ban = useMutation({
    mutationFn: (reason: string) => banUser(user.id, reason),
    onSuccess: () => finishAction(`${user.username} is banned and logged out everywhere.`),
  });
  const unban = useMutation({
    mutationFn: (reason: string) => unbanUser(user.id, reason),
    onSuccess: () => finishAction(`${user.username} can log in again.`),
  });
  const usernameReset = useMutation({
    mutationFn: (reason: string) => resetUsername(user.id, reason),
    onSuccess: (updatedUser) => finishAction(`The username is now ${updatedUser.username}.`),
  });
  const coinAdjustment = useMutation({
    mutationFn: ({ amount, reason }: { amount: number; reason: string }) =>
      adjustCoins(user.id, amount, reason),
    onSuccess: (result) => {
      setCoinAmountText("");
      return finishAction(
        `Coins changed from ${result.balance_before.toLocaleString("en")} to ${result.balance_after.toLocaleString("en")}.`,
      );
    },
  });
  const deletion = useConfirmedMutation({
    mutationFn: (reason: string) => deleteUser(user.id, reason),
    onSuccess: () => finishAction("The account is deleted."),
  });
  const verificationEmail = useMutation({
    mutationFn: () => resendVerificationEmail(user.id),
    onSuccess: () => setDoneMessage("Verification email sent."),
  });
  const passwordResetEmail = useMutation({
    mutationFn: () => sendPasswordResetEmail(user.id),
    onSuccess: () => setDoneMessage("Password reset email sent."),
  });

  const unavailableReason = describeWhyActionsAreOff(user, me);
  if (unavailableReason !== null) {
    return (
      <Card className="space-y-3">
        <h2 className="text-xl">Actions</h2>
        <p className="text-ink-soft">{unavailableReason}</p>
      </Card>
    );
  }

  const coinAdjustmentAmount = parseCoinAdjustment(coinAmountText, me.is_super_admin);
  // A piggy bank can't go below 0 coins (the server says not_enough_coins).
  const canAdjustCoins = coinAdjustmentAmount !== null && user.balance + coinAdjustmentAmount >= 0;
  const emailError = verificationEmail.error ?? passwordResetEmail.error;

  return (
    <Card className="space-y-4">
      <h2 className="text-xl">Actions</h2>
      {doneMessage !== null && <Notice tone="success">{doneMessage}</Notice>}
      {emailError && <Notice tone="error">{describeApiError(emailError)}</Notice>}

      <div className="flex flex-wrap gap-3">
        {!user.email_verified && (
          <Button
            variant="secondary"
            disabled={verificationEmail.isPending}
            onClick={() => verificationEmail.mutate()}
          >
            {verificationEmail.isPending ? "Sending..." : "Resend verification email"}
          </Button>
        )}
        <Button
          variant="secondary"
          disabled={passwordResetEmail.isPending}
          onClick={() => passwordResetEmail.mutate()}
        >
          {passwordResetEmail.isPending ? "Sending..." : "Send password reset"}
        </Button>
        <Button variant="secondary" onClick={() => openActionDialog("reset-username")}>
          Reset username
        </Button>
      </div>

      <div className="flex flex-wrap gap-3 border-t border-line pt-4">
        {user.is_banned ? (
          <Button variant="secondary" onClick={() => openActionDialog("unban")}>
            Unban
          </Button>
        ) : (
          <Button variant="danger" onClick={() => openActionDialog("ban")}>
            Ban
          </Button>
        )}
        <Button variant="danger" onClick={() => openActionDialog("adjust-coins")}>
          Adjust coins
        </Button>
        <Button variant="danger" onClick={() => openActionDialog("delete")}>
          Delete account
        </Button>
      </div>

      {openDialog === "ban" && (
        <ReasonDialog
          title={`Ban ${user.username}?`}
          confirmLabel="Ban"
          pendingLabel="Banning..."
          isDanger
          usernameToType={user.username}
          isPending={ban.isPending}
          error={ban.error}
          onConfirm={(reason) => ban.mutate(reason)}
          onClose={() => setOpenDialog(null)}
        >
          <p className="text-ink-soft">
            They're logged out everywhere right away and can't log in until unbanned.
          </p>
        </ReasonDialog>
      )}

      {openDialog === "unban" && (
        <ReasonDialog
          title={`Unban ${user.username}?`}
          confirmLabel="Unban"
          pendingLabel="Unbanning..."
          isDanger={false}
          usernameToType={null}
          isPending={unban.isPending}
          error={unban.error}
          onConfirm={(reason) => unban.mutate(reason)}
          onClose={() => setOpenDialog(null)}
        >
          <p className="text-ink-soft">They can log in and play again.</p>
        </ReasonDialog>
      )}

      {openDialog === "reset-username" && (
        <ReasonDialog
          title={`Reset ${user.username}'s username?`}
          confirmLabel="Reset username"
          pendingLabel="Resetting..."
          isDanger={false}
          usernameToType={null}
          isPending={usernameReset.isPending}
          error={usernameReset.error}
          onConfirm={(reason) => usernameReset.mutate(reason)}
          onClose={() => setOpenDialog(null)}
        >
          <p className="text-ink-soft">
            Their username becomes a random placeholder. They can pick a new one right away.
          </p>
        </ReasonDialog>
      )}

      {openDialog === "adjust-coins" && (
        <ReasonDialog
          title={`Adjust ${user.username}'s coins`}
          confirmLabel="Adjust coins"
          pendingLabel="Adjusting..."
          isDanger
          usernameToType={user.username}
          canConfirm={canAdjustCoins}
          isPending={coinAdjustment.isPending}
          error={coinAdjustment.error}
          onConfirm={(reason) => {
            if (coinAdjustmentAmount !== null) {
              coinAdjustment.mutate({ amount: coinAdjustmentAmount, reason });
            }
          }}
          onClose={() => setOpenDialog(null)}
        >
          <CoinAdjustmentFields
            balance={user.balance}
            amountText={coinAmountText}
            onAmountTextChange={setCoinAmountText}
            isSuperAdmin={me.is_super_admin}
          />
        </ReasonDialog>
      )}

      {openDialog === "delete" && !deletion.needsConfirmation && (
        <ReasonDialog
          title={`Delete ${user.username}'s account?`}
          confirmLabel="Delete account"
          pendingLabel="Deleting..."
          isDanger
          usernameToType={user.username}
          isPending={deletion.isPending}
          error={deletion.error}
          onConfirm={(reason) => deletion.mutate(reason)}
          onClose={() => setOpenDialog(null)}
        >
          <p className="text-ink-soft">
            Their personal data is removed and their rooms are deleted (open predictions give everyone their
            coins back). This can't be undone.
          </p>
        </ReasonDialog>
      )}

      {openDialog === "delete" && deletion.needsConfirmation && (
        <Modal title={`Delete ${user.username}'s account?`} onClose={deletion.cancel}>
          <ConfirmItsYou me={me} onConfirmed={deletion.retry} onCancel={deletion.cancel} />
        </Modal>
      )}
    </Card>
  );
}

/** The server refuses actions on yourself, other admins, the Super Admin and deleted accounts. */
function describeWhyActionsAreOff(user: AdminUserDetail, me: Me): string | null {
  if (user.is_deleted) {
    return "This account was deleted, so there's nothing left to change.";
  }
  if (user.id === me.id) {
    return "This is you. Admins can't use these actions on themselves.";
  }
  if (user.is_admin) {
    return "Admins can't use these actions on other admins or the Super Admin.";
  }
  return null;
}
