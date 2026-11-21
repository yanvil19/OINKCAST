import type { ReviewStatus } from "../../api/adminModeration";
import { SegmentedControl, type SegmentOption } from "../../components/SegmentedControl";
import { REVIEW_STATUS_LABELS } from "./moderationLabels";

const STATUS_OPTIONS: SegmentOption<ReviewStatus>[] = [
  { value: "open", label: REVIEW_STATUS_LABELS.open },
  { value: "reviewed", label: REVIEW_STATUS_LABELS.reviewed },
  { value: "dismissed", label: REVIEW_STATUS_LABELS.dismissed },
];

type Props = {
  label: string;
  value: ReviewStatus;
  onChange: (status: ReviewStatus) => void;
};

/** Open, Handled or Dismissed, for the report and text queues. */
export function ReviewStatusFilter({ label, value, onChange }: Props) {
  return <SegmentedControl label={label} options={STATUS_OPTIONS} value={value} onChange={onChange} />;
}
