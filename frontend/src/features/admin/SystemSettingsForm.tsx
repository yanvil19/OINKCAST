import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { saveAdminSettings, type AdminSettings, type SettingChanges } from "../../api/adminSettings";
import type { Me } from "../../api/me";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Notice } from "../../components/Notice";
import { SITE_CONFIG_QUERY_KEY } from "../../hooks/useSiteConfig";
import { ConfirmItsYou } from "../account/ConfirmItsYou";
import { useConfirmedMutation } from "../account/useConfirmedMutation";
import { SettingFieldInput } from "./SettingFieldInput";
import { checkDraft, draftFromValues, type SettingsDraft } from "./settingsDraft";
import { SettingsReview } from "./SettingsReview";
import { SETTING_GROUPS } from "./systemSettingFields";
import { ADMIN_SETTINGS_QUERY_KEY } from "./useAdminSettings";

type Props = {
  settings: AdminSettings;
  me: Me;
};

/**
 * The Super Admin's settings form (FRONTEND.md section 20): edit, check the changes, then save.
 * Saving needs a login or "confirm it's you" in the last 5 minutes (SECURITY.md section 22), so
 * the page asks for that when the server says so, then saves the same changes.
 */
export function SystemSettingsForm({ settings, me }: Props) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(() => draftFromValues(settings.values));
  const [problems, setProblems] = useState<string[]>([]);
  const [hasNothingToSave, setHasNothingToSave] = useState(false);
  const [changesToReview, setChangesToReview] = useState<SettingChanges | null>(null);
  const [hasSaved, setHasSaved] = useState(false);

  const save = useConfirmedMutation({
    mutationFn: saveAdminSettings,
    onSuccess: async (savedSettings) => {
      queryClient.setQueryData(ADMIN_SETTINGS_QUERY_KEY, savedSettings);
      setDraft(draftFromValues(savedSettings.values));
      setChangesToReview(null);
      setHasSaved(true);
      // Every page reads the public part of these settings (limits, sign-ups open) from /api/config.
      await queryClient.invalidateQueries({ queryKey: SITE_CONFIG_QUERY_KEY });
    },
  });

  function updateDraft<Name extends keyof SettingsDraft>(name: Name, value: SettingsDraft[Name]) {
    setDraft((currentDraft) => ({ ...currentDraft, [name]: value }));
    setHasSaved(false);
    setHasNothingToSave(false);
  }

  function handleReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const draftCheck = checkDraft(draft, settings);
    setProblems(draftCheck.problems);

    if (draftCheck.problems.length > 0) {
      return;
    }
    if (Object.keys(draftCheck.changes).length === 0) {
      setHasNothingToSave(true);
      return;
    }
    setChangesToReview(draftCheck.changes);
  }

  function backToEditing() {
    setChangesToReview(null);
    // Also forgets the error from the last try, if there was one.
    save.cancel();
  }

  if (save.needsConfirmation) {
    return (
      <Card>
        <ConfirmItsYou me={me} onConfirmed={save.retry} onCancel={save.cancel} />
      </Card>
    );
  }

  if (changesToReview !== null) {
    return (
      <SettingsReview
        settings={settings}
        changes={changesToReview}
        isSaving={save.isPending}
        saveError={save.error}
        onSave={() => save.mutate(changesToReview)}
        onBack={backToEditing}
      />
    );
  }

  return (
    // noValidate: the form explains problems in its own words (checkDraft) instead of the browser's bubbles.
    <form noValidate onSubmit={handleReview} className="space-y-6">
      {hasSaved && <Notice tone="info">Settings saved. They apply to new actions from now on.</Notice>}

      {SETTING_GROUPS.map((group) => (
        <Card key={group.heading} className="space-y-6">
          <h2 className="text-xl">{group.heading}</h2>
          {group.fields.map((field) => (
            <SettingFieldInput
              key={field.name}
              field={field}
              draft={draft}
              settings={settings}
              onChange={updateDraft}
            />
          ))}
        </Card>
      ))}

      {problems.length > 0 && (
        <Notice tone="error">
          <p>Fix these first:</p>
          <ul className="mt-1 list-disc pl-5">
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </Notice>
      )}
      {hasNothingToSave && <Notice tone="info">You haven't changed any settings yet.</Notice>}

      <Button type="submit" className="w-full">
        Review changes
      </Button>
    </form>
  );
}
