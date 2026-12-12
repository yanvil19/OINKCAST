import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { ApiError, describeApiError } from "../../api/client";
import type { DesignReport, ReportReason } from "../../api/reports";
import { Button } from "../../components/Button";
import { Modal } from "../../components/Modal";
import { Notice } from "../../components/Notice";
import { TextArea } from "../../components/TextArea";

// The server's longest report details (backend REPORT_DETAILS_MAX_LENGTH).
const DETAILS_MAX_LENGTH = 300;

const REASON_OPTIONS: { value: ReportReason; label: string }[] = [
  { value: "inappropriate", label: "It's inappropriate" },
  { value: "hateful", label: "It's hateful" },
  { value: "sexual", label: "It's sexual" },
  { value: "other", label: "Something else" },
];

type Props = {
  /** "Report this coin" */
  title: string;
  /** What happens next, e.g. "An Oinkcast admin will take a look at Snack Club's coin." */
  thanksText: string;
  sendReport: (report: DesignReport) => Promise<void>;
  onClose: () => void;
};

/** Report a room's coin or a player's frame (FRONTEND.md section 11): pick a reason, send, then a thank-you. */
export function ReportDesignDialog({ title, thanksText, sendReport, onClose }: Props) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");

  const report = useMutation({
    mutationFn: (chosenReason: ReportReason) => sendReport({ reason: chosenReason, details }),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (reason === null) {
      return;
    }
    report.mutate(reason);
  }

  // Reporting twice is fine for the player: their first report is already with the admins.
  const isAlreadyReported = report.error instanceof ApiError && report.error.code === "already_reported";
  if (report.isSuccess || isAlreadyReported) {
    return (
      <Modal title="Thanks for telling us" onClose={onClose}>
        <p className="text-ink-soft">{thanksText}</p>
        <Button className="w-full" onClick={onClose}>
          Close
        </Button>
      </Modal>
    );
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <fieldset className="space-y-2">
          <legend className="mb-2 text-ink-soft">What's wrong with it?</legend>
          {REASON_OPTIONS.map((option) => (
            <label
              key={option.value}
              className="pixel-button flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 button-edge-line button-fill-page has-checked:button-edge-ink has-checked:button-fill-surface"
            >
              <input
                type="radio"
                name="report-reason"
                value={option.value}
                checked={reason === option.value}
                onChange={() => setReason(option.value)}
                className="size-5 shrink-0 accent-ink"
                required
              />
              <span className="text-ink">{option.label}</span>
            </label>
          ))}
        </fieldset>
        <TextArea
          label="More details (optional)"
          name="report-details"
          maxLength={DETAILS_MAX_LENGTH}
          value={details}
          onChange={(event) => setDetails(event.target.value)}
        />
        {report.error && <Notice tone="error">{describeApiError(report.error)}</Notice>}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button type="submit" className="sm:flex-1" disabled={reason === null || report.isPending}>
            {report.isPending ? "Sending..." : "Send report"}
          </Button>
          <Button variant="secondary" className="sm:flex-1" onClick={onClose}>
            Back
          </Button>
        </div>
      </form>
    </Modal>
  );
}
