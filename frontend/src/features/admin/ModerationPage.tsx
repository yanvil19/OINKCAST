import { useState } from "react";
import { useSearchParams } from "react-router";

import { Notice } from "../../components/Notice";
import { SegmentedControl, type SegmentOption } from "../../components/SegmentedControl";
import { CoinReviewQueue } from "./CoinReviewQueue";
import { FrameReviewQueue } from "./FrameReviewQueue";
import { ReportQueue } from "./ReportQueue";
import { RoomLookup } from "./RoomLookup";
import { TextReviewQueue } from "./TextReviewQueue";

type QueueName = "reports" | "coins" | "frames" | "text" | "rooms";

const QUEUE_OPTIONS: SegmentOption<QueueName>[] = [
  { value: "reports", label: "Reports" },
  { value: "coins", label: "Coins" },
  { value: "frames", label: "Frames" },
  { value: "text", label: "Text" },
  { value: "rooms", label: "Rooms" },
];

/** Reads ?queue= from the address, so the admin home's cards can open the right queue. */
function pickQueue(queueParam: string | null): QueueName {
  const matchingOption = QUEUE_OPTIONS.find((option) => option.value === queueParam);
  return matchingOption?.value ?? "reports";
}

/**
 * /admin/moderation (FRONTEND.md section 20): reported coins and frames, coins, frames and text
 * waiting for review, and finding a room to delete it or cancel or remove its predictions.
 */
export function ModerationPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  const queue = pickQueue(searchParams.get("queue"));

  function showQueue(nextQueue: QueueName) {
    setDoneMessage(null);
    setSearchParams({ queue: nextQueue }, { replace: true });
  }

  return (
    <section className="space-y-6">
      <h1>Moderation</h1>
      <div className="max-w-full overflow-x-auto">
        <SegmentedControl
          label="Moderation queue"
          options={QUEUE_OPTIONS}
          value={queue}
          onChange={showQueue}
        />
      </div>
      {doneMessage !== null && <Notice tone="success">{doneMessage}</Notice>}
      <ChosenQueue queue={queue} onDone={setDoneMessage} />
    </section>
  );
}

function ChosenQueue({ queue, onDone }: { queue: QueueName; onDone: (message: string) => void }) {
  if (queue === "coins") {
    return <CoinReviewQueue onDone={onDone} />;
  }
  if (queue === "frames") {
    return <FrameReviewQueue onDone={onDone} />;
  }
  if (queue === "text") {
    return <TextReviewQueue onDone={onDone} />;
  }
  if (queue === "rooms") {
    return <RoomLookup onDone={onDone} />;
  }
  return <ReportQueue onDone={onDone} />;
}
