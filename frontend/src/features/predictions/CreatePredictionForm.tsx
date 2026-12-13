import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useId, useRef, useState, type FormEvent } from "react";

import { describeApiError } from "../../api/client";
import type { PredictionSuggestion } from "../../api/ai";
import { createPrediction, QUESTION_MAX_LENGTH } from "../../api/predictions";
import type { RoomDetail } from "../../api/rooms";
import type { SiteLimits } from "../../api/siteConfig";
import { Button } from "../../components/Button";
import { describeDuration } from "../../components/describeCount";
import { CloseIcon, PlusIcon } from "../../components/Icons";
import { Loader } from "../../components/Loader";
import { Modal } from "../../components/Modal";
import { Notice } from "../../components/Notice";
import { TextArea } from "../../components/TextArea";
import { TextInput } from "../../components/TextInput";
import { useSiteConfig } from "../../hooks/useSiteConfig";
import { PredictionHelper } from "./PredictionHelper";
import { predictionListQueryKey } from "./predictionQueries";
import {
  chosenTimerSeconds,
  presetsWithinLimits,
  startingTimerDraft,
  type TimerDraft,
} from "./predictionTimer";
import { TimerField } from "./TimerField";

// The same limits as the server (DATABASE.md section 6). The server checks them again.
const ANSWER_MAX_LENGTH = 60;
const RULES_MAX_LENGTH = 500;
const MIN_ANSWERS = 2;
const MAX_ANSWERS = 10;

type Props = {
  room: RoomDetail;
  /** After the prediction is posted (the form is done). */
  onPosted: () => void;
  /** "Close" or Escape: close the form without posting. */
  onClose: () => void;
};

/**
 * "New prediction" for the room's owner and mods (FRONTEND.md section 9), in a dialog over the
 * room. A click outside it doesn't close it, so nothing typed gets lost by accident.
 */
export function CreatePredictionForm({ room, onPosted, onClose }: Props) {
  const siteConfig = useSiteConfig();
  if (!siteConfig.data) {
    return null;
  }
  return (
    <PredictionFields
      room={room}
      limits={siteConfig.data.limits}
      isAiHelperOn={siteConfig.data.ai_features_enabled}
      onPosted={onPosted}
      onClose={onClose}
    />
  );
}

type FieldsProps = Props & {
  limits: SiteLimits;
  isAiHelperOn: boolean;
};

/** An answer being typed. The key keeps each field's focus when another answer is removed. */
type DraftAnswer = {
  key: number;
  text: string;
};

function PredictionFields({ room, limits, isAiHelperOn, onPosted, onClose }: FieldsProps) {
  const queryClient = useQueryClient();
  const duplicateMessageId = useId();
  const [question, setQuestion] = useState("");
  const [answers, setAnswers] = useState<DraftAnswer[]>([
    { key: 1, text: "" },
    { key: 2, text: "" },
  ]);
  const nextAnswerKey = useRef(3);
  const timerPresets = presetsWithinLimits(
    limits.prediction_timer_min_seconds,
    limits.prediction_timer_max_seconds,
  );
  const [timer, setTimer] = useState<TimerDraft>(() => startingTimerDraft(timerPresets));
  const [rules, setRules] = useState("");
  const [timerError, setTimerError] = useState<string | null>(null);

  const answerTexts = answers.map((answer) => answer.text.trim().toLowerCase());
  const duplicateTexts = new Set(
    answerTexts.filter((answer, index) => answer !== "" && answerTexts.indexOf(answer) !== index),
  );
  const hasDuplicateAnswers = duplicateTexts.size > 0;

  const shortestTimer = describeDuration(limits.prediction_timer_min_seconds);
  const longestTimer = describeDuration(limits.prediction_timer_max_seconds);

  const create = useMutation({
    mutationFn: (timerSeconds: number) =>
      createPrediction(room.id, {
        question,
        answers: answers.map((answer) => answer.text),
        rules,
        timer_seconds: timerSeconds,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: predictionListQueryKey(room.id, "active") });
      onPosted();
    },
  });

  function changeAnswer(changedKey: number, text: string) {
    setAnswers((oldAnswers) =>
      oldAnswers.map((answer) => {
        if (answer.key === changedKey) {
          return { ...answer, text };
        }
        return answer;
      }),
    );
  }

  function takeAnswerKey(): number {
    const key = nextAnswerKey.current;
    nextAnswerKey.current += 1;
    return key;
  }

  function addAnswer() {
    const key = takeAnswerKey();
    setAnswers((oldAnswers) => [...oldAnswers, { key, text: "" }]);
  }

  /** Put the AI's suggestion in the fields, where the player can still change everything. */
  function fillFromSuggestion(suggestion: PredictionSuggestion) {
    const suggestedAnswers = suggestion.answers.map((text) => ({ key: takeAnswerKey(), text }));
    while (suggestedAnswers.length < MIN_ANSWERS) {
      suggestedAnswers.push({ key: takeAnswerKey(), text: "" });
    }
    setQuestion(suggestion.question);
    setAnswers(suggestedAnswers);
    setRules(suggestion.rules);
  }

  function removeAnswer(removedKey: number) {
    setAnswers((oldAnswers) => oldAnswers.filter((answer) => answer.key !== removedKey));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (hasDuplicateAnswers || create.isPending) {
      return;
    }
    // A custom timer is typed in minutes, hours or days, so check it here for a clear message.
    const timerSeconds = chosenTimerSeconds(timer);
    const isTimerAllowed =
      timerSeconds !== null &&
      timerSeconds >= limits.prediction_timer_min_seconds &&
      timerSeconds <= limits.prediction_timer_max_seconds;
    if (!isTimerAllowed) {
      setTimerError(`Picks can stay open from ${shortestTimer} to ${longestTimer}.`);
      return;
    }
    setTimerError(null);
    create.mutate(timerSeconds);
  }

  const fields = (
    <>
      {isAiHelperOn && <PredictionHelper roomId={room.id} onSuggestion={fillFromSuggestion} />}

      <form onSubmit={handleSubmit} className="space-y-6">
        <TextInput
          label="Question"
          name="question"
          maxLength={QUESTION_MAX_LENGTH}
          required
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
        />

        <fieldset className="space-y-4">
          <legend className="mb-4 mono-label text-ink-faint">Answers</legend>
          {answers.map((answer, answerIndex) => {
            const answerNumber = answerIndex + 1;
            const isDuplicate = duplicateTexts.has(answerTexts[answerIndex] ?? "");
            return (
              <div key={answer.key} className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <TextInput
                    label={`Answer ${answerNumber}`}
                    maxLength={ANSWER_MAX_LENGTH}
                    required
                    value={answer.text}
                    aria-invalid={isDuplicate || undefined}
                    aria-describedby={isDuplicate ? duplicateMessageId : undefined}
                    onChange={(event) => changeAnswer(answer.key, event.target.value)}
                  />
                </div>
                {answers.length > MIN_ANSWERS && (
                  <Button
                    variant="danger"
                    aria-label={`Remove answer ${answerNumber}`}
                    onClick={() => removeAnswer(answer.key)}
                    className="size-11 shrink-0 px-0!"
                  >
                    <CloseIcon />
                  </Button>
                )}
              </div>
            );
          })}
          <div
            id={duplicateMessageId}
            aria-live="polite"
            className={hasDuplicateAnswers ? undefined : "sr-only"}
          >
            {hasDuplicateAnswers && (
              <Notice tone="error" shouldAnnounce={false}>
                Each answer must be different.
              </Notice>
            )}
          </div>
          {answers.length < MAX_ANSWERS ? (
            <Button variant="success" onClick={addAnswer}>
              <PlusIcon />
              Add answer
            </Button>
          ) : (
            <p className="text-sm text-ink-faint">{MAX_ANSWERS} answers is the most.</p>
          )}
        </fieldset>

        <TimerField
          draft={timer}
          presets={timerPresets}
          shortestTimer={shortestTimer}
          longestTimer={longestTimer}
          error={timerError}
          onChange={setTimer}
        />

        <div className="space-y-2">
          <TextArea
            label="Result rules (optional)"
            name="rules"
            maxLength={RULES_MAX_LENGTH}
            value={rules}
            onChange={(event) => setRules(event.target.value)}
          />
          <p className="text-sm text-ink-faint">
            How you'll decide the correct answer, so nobody argues later.
          </p>
        </div>

        {create.error && <Notice tone="error">{describeApiError(create.error)}</Notice>}

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button type="submit" variant="success" disabled={hasDuplicateAnswers}>
            Start Prediction!
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </form>
    </>
  );

  return (
    <Modal
      title="New prediction"
      onClose={create.isPending ? undefined : onClose}
      shouldCloseOnScrimClick={false}
    >
      {create.isPending ? (
        <div ref={(element) => element?.focus()} tabIndex={-1} className="space-y-4">
          <Loader message="Generating..." />
          <div
            role="progressbar"
            aria-label="Starting prediction"
            className="h-2 overflow-hidden rounded-full bg-line"
          >
            <div className="h-full w-1/3 rounded-full bg-ink motion-safe:animate-prediction-progress" />
          </div>
        </div>
      ) : (
        fields
      )}
    </Modal>
  );
}
