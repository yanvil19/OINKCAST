import { useMutation } from "@tanstack/react-query";
import { useId, useState } from "react";

import type { OwnDesign } from "../../api/designs";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import type { DesignKind } from "../../components/defaultDesigns";
import { DesignIcon } from "../../components/DesignIcon";
import { Notice } from "../../components/Notice";
import type { PixelDesign } from "../../components/pixelDesign";
import { DESIGN_TEXTS } from "./designTexts";
import { PixelDesigner } from "./PixelDesigner";

type Props = {
  kind: DesignKind;
  /** My newest design, or null when I never drew one. */
  myDesign: OwnDesign | null;
  /** What everyone sees, or null for the default one. */
  shownDesign: PixelDesign | null;
  /** Saves the design and refreshes what shows it. */
  onSave: (design: PixelDesign) => Promise<void>;
};

/**
 * A card for my own design (a room's coin, or my frame): what it looks like now, whether an admin
 * still has to look at the newest one, and the designer to change it. Editing is free.
 */
export function DesignSettings({ kind, myDesign, shownDesign, onSave }: Props) {
  const texts = DESIGN_TEXTS[kind];
  const headingId = useId();
  const [isEditing, setIsEditing] = useState(false);

  const save = useMutation({
    mutationFn: onSave,
    onSuccess: () => setIsEditing(false),
  });

  return (
    <Card>
      <section aria-labelledby={headingId} className="space-y-4">
        <h2 id={headingId} className="text-xl">
          {texts.cardTitle}
        </h2>

        {isEditing ? (
          <PixelDesigner
            kind={kind}
            initialDesign={myDesign}
            isSaving={save.isPending}
            saveError={save.error}
            onSave={(design) => save.mutate(design)}
            otherAction={
              <Button variant="secondary" onClick={() => setIsEditing(false)}>
                Close
              </Button>
            }
          />
        ) : (
          <>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex size-28 shrink-0 items-center justify-center rounded-xl bg-surface">
                <DesignIcon kind={kind} design={myDesign ?? shownDesign} size="large" />
              </div>
              <DesignStatusText kind={kind} myDesign={myDesign} shownDesign={shownDesign} />
            </div>
            {save.isSuccess && <Notice tone="success">{texts.savedMessage}</Notice>}
            <Button variant={myDesign === null ? "success" : "secondary"} onClick={() => setIsEditing(true)}>
              {myDesign === null ? texts.startButton : texts.editButton}
            </Button>
          </>
        )}
      </section>
    </Card>
  );
}

type StatusProps = Pick<Props, "kind" | "myDesign" | "shownDesign">;

function DesignStatusText({ kind, myDesign, shownDesign }: StatusProps) {
  const texts = DESIGN_TEXTS[kind];
  if (myDesign === null) {
    return <p className="text-ink-soft">{texts.noDesignYet}</p>;
  }
  if (myDesign.status === "approved") {
    return <p className="text-ink-soft">{texts.approved}</p>;
  }

  // What everyone sees while the newest design isn't approved.
  let shownText = texts.showsDefault;
  if (shownDesign !== null) {
    shownText = texts.showsLastDesign;
  }
  if (myDesign.status === "pending_review") {
    return (
      <Notice tone="warning" shouldAnnounce={false}>
        {texts.waiting} Until then, {shownText}.
      </Notice>
    );
  }
  return (
    <Notice tone="error" shouldAnnounce={false}>
      {texts.rejected}, so {shownText}. Try a different design.
    </Notice>
  );
}
