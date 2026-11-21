import { useState, type FormEvent, type ReactNode } from "react";

import { describeApiError } from "../../api/client";
import { Button } from "../../components/Button";
import { Modal } from "../../components/Modal";
import { Notice } from "../../components/Notice";
import { TextArea } from "../../components/TextArea";
import { TextInput } from "../../components/TextInput";

// The server's longest reason (backend REASON_INPUT_MAX_LENGTH).
const REASON_MAX_LENGTH = 500;

type Props = {
  title: string;
  /** What will happen, and any extra fields (like the coin amount). */
  children: ReactNode;
  confirmLabel: string;
  pendingLabel: string;
  /** Rose confirm button for ban, delete and coin changes (STYLES.md section 17). */
  isDanger: boolean;
  /** For dangerous actions: the admin types this username before confirming (FRONTEND.md section 20). */
  usernameToType: string | null;
  /** False while the extra fields aren't filled in right. */
  canConfirm?: boolean;
  isPending: boolean;
  error: Error | null;
  onConfirm: (reason: string) => void;
  onClose: () => void;
};

/**
 * The confirm dialog for admin actions that need a reason (saved in the audit log). Dangerous
 * ones also ask for the username, so the admin can't act on the wrong person by mistake.
 */
export function ReasonDialog({
  title,
  children,
  confirmLabel,
  pendingLabel,
  isDanger,
  usernameToType,
  canConfirm = true,
  isPending,
  error,
  onConfirm,
  onClose,
}: Props) {
  const [reason, setReason] = useState("");
  const [typedUsername, setTypedUsername] = useState("");

  const isReasonWritten = reason.trim() !== "";
  const isUsernameTyped = usernameToType === null || typedUsername.trim() === usernameToType;
  const isReady = canConfirm && isReasonWritten && isUsernameTyped;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isReady) {
      return;
    }
    onConfirm(reason.trim());
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {children}
        <TextArea
          label="Reason (saved in the audit log)"
          name="reason"
          maxLength={REASON_MAX_LENGTH}
          required
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        {usernameToType !== null && (
          <TextInput
            label={`Type ${usernameToType} to confirm`}
            name="confirm-username"
            autoComplete="off"
            value={typedUsername}
            onChange={(event) => setTypedUsername(event.target.value)}
          />
        )}
        {error && <Notice tone="error">{describeApiError(error)}</Notice>}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            type="submit"
            variant={isDanger ? "danger" : "primary"}
            className="sm:flex-1"
            disabled={!isReady || isPending}
          >
            {isPending ? pendingLabel : confirmLabel}
          </Button>
          <Button variant="secondary" className="sm:flex-1" onClick={onClose}>
            Back
          </Button>
        </div>
      </form>
    </Modal>
  );
}
