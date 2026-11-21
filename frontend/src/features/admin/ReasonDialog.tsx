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
  /** Rose confirm button for bans, deleting, removing and coin changes (STYLES.md section 17). */
  isDanger: boolean;
  /**
   * For dangerous actions: the admin types this username or room name before confirming
   * (FRONTEND.md section 20), so they can't act on the wrong one by mistake.
   */
  nameToType: string | null;
  /** False while the extra fields aren't filled in right. */
  canConfirm?: boolean;
  isPending: boolean;
  error: Error | null;
  onConfirm: (reason: string) => void;
  onClose: () => void;
};

/**
 * The confirm dialog for admin actions that need a reason (saved in the audit log). Dangerous
 * ones also ask for the username or room name.
 */
export function ReasonDialog({
  title,
  children,
  confirmLabel,
  pendingLabel,
  isDanger,
  nameToType,
  canConfirm = true,
  isPending,
  error,
  onConfirm,
  onClose,
}: Props) {
  const [reason, setReason] = useState("");
  const [typedName, setTypedName] = useState("");

  const isReasonWritten = reason.trim() !== "";
  const isNameTyped = nameToType === null || typedName.trim() === nameToType;
  const isReady = canConfirm && isReasonWritten && isNameTyped;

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
        {nameToType !== null && (
          <TextInput
            label={`Type ${nameToType} to confirm`}
            name="confirm-name"
            autoComplete="off"
            value={typedName}
            onChange={(event) => setTypedName(event.target.value)}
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
