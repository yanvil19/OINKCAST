import { useEffect, useState } from "react";

import { Button } from "../../components/Button";
import { CheckIcon, LinkIcon } from "../../components/Icons";

// How long "Copied!" shows before the button says "Copy invite link" again.
const COPIED_MESSAGE_MILLISECONDS = 2000;

type Props = {
  inviteCode: string;
};

/**
 * The room's invite code and a button that copies the invite link (FRONTEND.md section 8).
 * Only the owner and mods get the code from the server.
 */
export function InviteBox({ inviteCode }: Props) {
  const [copyState, setCopyState] = useState<"ready" | "copied" | "failed">("ready");
  const inviteLink = `${window.location.origin}/join/${inviteCode}`;

  useEffect(() => {
    if (copyState !== "copied") {
      return;
    }
    const timer = window.setTimeout(() => setCopyState("ready"), COPIED_MESSAGE_MILLISECONDS);
    return () => window.clearTimeout(timer);
  }, [copyState]);

  async function copyInviteLink() {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopyState("copied");
    } catch {
      // Some browsers block the clipboard. The code is on screen to copy by hand.
      setCopyState("failed");
    }
  }

  return (
    <section
      aria-labelledby="invite-heading"
      className="space-y-3 rounded-xl border border-line bg-page p-4 sm:p-6"
    >
      <h2 id="invite-heading" className="text-xl">
        Invite friends
      </h2>
      <p className="text-sm text-ink-soft">Share the link, or tell them the room code.</p>
      <p className="font-pixel text-2xl tracking-wide break-all text-ink">{inviteCode}</p>
      <Button variant="secondary" className="w-full" onClick={() => void copyInviteLink()}>
        {copyState === "copied" ? <CheckIcon /> : <LinkIcon />}
        {copyState === "copied" ? "Copied!" : "Copy invite link"}
      </Button>
      {copyState === "failed" && (
        <p role="alert" className="text-sm break-all text-ink-soft">
          Couldn't copy. Here's the link: {inviteLink}
        </p>
      )}
    </section>
  );
}
