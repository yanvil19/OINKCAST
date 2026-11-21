import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useId, useRef, useState, type FormEvent } from "react";

import { describeApiError } from "../../api/client";
import type { PredictionSuggestion } from "../../api/ai";
import { createPrediction } from "../../api/predictions";
import type { RoomDetail } from "../../api/rooms";
import type { SiteLimits } from "../../api/siteConfig";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { describeDuration } from "../../components/describeCount";
import { CloseIcon, PlusIcon } from "../../components/Icons";
import { Notice } from "../../components/Notice";
import { SegmentedControl, type SegmentOption } from "../../components/SegmentedControl";
import { TextArea } from "../../components/TextArea";
import { TextInput } from "../../components/TextInput";
import { useSiteConfig } from "../../hooks/useSiteConfig";
import { PredictionHelper } from "./PredictionHelper";
import { predictionListQueryKey } from "./predictionQueries";
import { timerToSeconds, type TimerUnit } from "./predictionTimer";

// The same limits as the server (DATABASE.md section 6). The server checks them again.
const QUESTION_MAX_LENGTH = 200;
const ANSWER_MAX_LENGTH = 60;
const RULES_MAX_LENGTH = 500;
const MIN_ANSWERS = 2;
const MAX_ANSWERS = 10;

const DEFAULT_TIMER_AMOUNT = "10";
const DEFAULT_TIMER_UNIT: TimerUnit = "minutes";

const TIMER_UNIT_OPTIONS: SegmentOption<TimerUnit>[] = [
  { value: "minutes", label: "Minutes" },
  { value: "hours", label: "Hours" },
  { value: "days", label: "Days" },
];

type Props = {
  room: RoomDetail;
  onClose: () => void;
};

/** "New prediction" for the room's owner and mods (FRONTEND.md section 9). */
export function CreatePredictionForm({ room, onClose }: Props) {
  const siteConfig = useSiteConfig();
  if (!siteConfig.data) {
    return null;
  }
  return (
    <PredictionFields
      room={room}
      limits={siteConfig.data.limits}
      isAiHelperOn={siteConfig.data.ai_features_enabled}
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

function PredictionFields({ room, limits, isAiHelperOn, onClose }: FieldsProps) {
  const headingId = useId();
  const queryClient = useQueryClient();
  const [question, setQuestion] = useState("");
  const [answers, setAnswers] = useState<DraftAnswer[]>([
    { key: 1, text: "" },
    { key: 2, text: "" },
  ]);
  const nextAnswerKey = useRef(3);
  const [timerAmount, setTimerAmount] = useState(DEFAULT_TIMER_AMOUNT);
  const [timerUnit, setTimerUnit] = useState<TimerUnit>(DEFAULT_TIMER_UNIT);
  const [rules, setRules] = useState("");
  const [timerError, setTimerError] = useState<string | null>(null);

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
      onClose();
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
    // The timer is typed in minutes, hours or days, so check it here for a clear message.
    const timerSeconds = timerToSeconds(timerAmount, timerUnit);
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

  return (
    <Card>
      <section aria-labelledby={headingId} className="space-y-5">
        <h3 id={headingId} className="text-xl">
          New prediction
        </h3>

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
              return (
                <div key={answer.key} className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <TextInput
                      label={`Answer ${answerNumber}`}
                      maxLength={ANSWER_MAX_LENGTH}
                      required
                      value={answer.text}
                      onChange={(event) => changeAnswer(answer.key, event.target.value)}
                    />
                  </div>
                  {answers.length > MIN_ANSWERS && (
                    <button
                      type="button"
                      aria-label={`Remove answer ${answerNumber}`}
                      onClick={() => removeAnswer(answer.key)}
                      className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-ink-faint text-ink transition hover:bg-surface"
                    >
                      <CloseIcon />
                    </button>
                  )}
                </div>
              );
            })}
            {answers.length < MAX_ANSWERS ? (
              <Button variant="secondary" onClick={addAnswer}>
                <PlusIcon />
                Add answer
              </Button>
            ) : (
              <p className="text-sm text-ink-faint">{MAX_ANSWERS} answers is the most.</p>
            )}
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="mb-4 mono-label text-ink-faint">Picks close in</legend>
            <div className="flex flex-wrap items-center gap-3">
              <div className="w-28">
                <TextInput
                  label="How long"
                  type="number"
                  inputMode="numeric"
                  name="timer"
                  min={1}
                  required
                  value={timerAmount}
                  onChange={(event) => setTimerAmount(event.target.value)}
                />
              </div>
              <SegmentedControl
                label="Time unit"
                options={TIMER_UNIT_OPTIONS}
                value={timerUnit}
                onChange={setTimerUnit}
              />
            </div>
            <p className="text-sm text-ink-faint">
              From {shortestTimer} to {longestTimer}.
            </p>
            {timerError !== null && <Notice tone="error">{timerError}</Notice>}
          </fieldset>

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
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? "Posting..." : "Post prediction"}
            </Button>
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          </div>
        </form>
      </section>
    </Card>
  );
}
