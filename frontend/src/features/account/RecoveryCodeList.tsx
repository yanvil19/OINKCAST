import { useState } from "react";

import { Button } from "../../components/Button";
import { Notice } from "../../components/Notice";

type CopyState = "not_copied" | "copied" | "copy_failed";

type Props = {
  codes: string[];
};

/** The recovery codes in a box, with a button that copies them all, one per line. */
export function RecoveryCodeList({ codes }: Props) {
  const [copyState, setCopyState] = useState<CopyState>("not_copied");

  async function copyCodes() {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      setCopyState("copied");
    } catch {
      // The browser refused (e.g. no clipboard permission). The codes can still be selected.
      setCopyState("copy_failed");
    }
  }

  let copyLabel = "Copy codes";
  if (copyState === "copied") {
    copyLabel = "Copied!";
  }

  return (
    <div className="space-y-4">
      <ul className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-lg border border-line bg-surface px-4 py-3 font-mono text-ink">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>

      {copyState === "copy_failed" && (
        <Notice tone="error">Couldn't copy the codes. Select them and copy them yourself.</Notice>
      )}

      <Button variant="secondary" className="w-full" onClick={() => void copyCodes()}>
        {copyLabel}
      </Button>
    </div>
  );
}
