import { describeApiError } from "../../api/client";
import type { Me } from "../../api/me";
import { Button } from "../../components/Button";
import { Modal } from "../../components/Modal";
import { Notice } from "../../components/Notice";
import { ConfirmItsYou } from "../account/ConfirmItsYou";

/** The parts of `useConfirmedMutation` this dialog needs. */
type ConfirmedChange = {
  isPending: boolean;
  error: Error | null;
  needsConfirmation: boolean;
  retry: () => void;
  cancel: () => void;
};

type Props = {
  title: string;
  description: string;
  confirmLabel: string;
  isDanger: boolean;
  change: ConfirmedChange;
  me: Me;
  onConfirm: () => void;
  onClose: () => void;
};

/**
 * "Make admin" or "Remove admin" confirm step. When the last login was over 5 minutes ago, the
 * server asks for "confirm it's you" first, then the same change is sent again.
 */
export function TeamChangeDialog({
  title,
  description,
  confirmLabel,
  isDanger,
  change,
  me,
  onConfirm,
  onClose,
}: Props) {
  if (change.needsConfirmation) {
    return (
      <Modal title={title} onClose={change.cancel}>
        <ConfirmItsYou me={me} onConfirmed={change.retry} onCancel={change.cancel} />
      </Modal>
    );
  }

  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-ink-soft">{description}</p>
      {change.error && <Notice tone="error">{describeApiError(change.error)}</Notice>}
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button
          variant={isDanger ? "danger" : "primary"}
          className="sm:flex-1"
          disabled={change.isPending}
          onClick={onConfirm}
        >
          {change.isPending ? "Saving..." : confirmLabel}
        </Button>
        <Button variant="secondary" className="sm:flex-1" onClick={onClose}>
          Back
        </Button>
      </div>
    </Modal>
  );
}
