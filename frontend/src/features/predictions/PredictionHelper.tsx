import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useId, useState, type FormEvent } from "react";

import { suggestPrediction, type PredictionSuggestion } from "../../api/ai";
import { describeApiError } from "../../api/client";
import type { Me } from "../../api/me";
import { Button } from "../../components/Button";
import { countWithWord } from "../../components/describeCount";
import { Notice } from "../../components/Notice";
import { TextInput } from "../../components/TextInput";
import { ME_QUERY_KEY, useMe } from "../../hooks/useMe";

// The same limits as the server's request schema.
const IDEA_MIN_LENGTH = 3;
const IDEA_MAX_LENGTH = 300;

type Props = {
  roomId: number;
  /** Fills the form with the suggestion. The player still checks it and posts it themselves. */
  onSuggestion: (suggestion: PredictionSuggestion) => void;
};

/**
 * "Help me write this" (FRONTEND.md section 12): type a rough idea, and the AI suggests a
 * question, answers and result rules for the form. Shows how many helps are left today.
 */
export function PredictionHelper({ roomId, onSuggestion }: Props) {
  const me = useMe();
  const queryClient = useQueryClient();
  const ideaHintId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [idea, setIdea] = useState("");

  const suggest = useMutation({
    mutationFn: () => suggestPrediction(roomId, idea),
    onSuccess: (suggestion) => {
      queryClient.setQueryData<Me>(ME_QUERY_KEY, (oldMe) => {
        if (oldMe === undefined) {
          return oldMe;
        }
        return { ...oldMe, ai_helper_uses_left: suggestion.uses_left };
      });
      onSuggestion(suggestion);
      setIdea("");
      setIsOpen(false);
    },
  });

  if (!me.data) {
    return null;
  }
  const usesLeft = me.data.ai_helper_uses_left;
  const canAsk = usesLeft > 0 && idea.trim().length >= IDEA_MIN_LENGTH;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canAsk) {
      return;
    }
    suggest.mutate();
  }

  if (!isOpen) {
    return (
      <div className="space-y-2">
        {suggest.isSuccess && (
          <Notice tone="success">
            Piggy wrote a draft below. Check it and change anything before you post it.
          </Notice>
        )}
        <Button variant="success" onClick={() => setIsOpen(true)}>
          Help me write this
        </Button>
      </div>
    );
  }

  return (
    // Its own form, so Enter in the idea box asks for a draft instead of posting the prediction.
    <form onSubmit={handleSubmit} className="space-y-3 rounded-xl bg-surface p-4">
      <TextInput
        label="Your idea"
        name="idea"
        minLength={IDEA_MIN_LENGTH}
        maxLength={IDEA_MAX_LENGTH}
        aria-describedby={ideaHintId}
        value={idea}
        onChange={(event) => setIdea(event.target.value)}
      />
      <p id={ideaHintId} className="text-sm text-ink-faint">
        A few words are enough, like "rain at the picnic on Saturday". {describeUsesLeft(usesLeft)}
      </p>
      {suggest.error && <Notice tone="error">{describeApiError(suggest.error)}</Notice>}
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button type="submit" variant="success" disabled={!canAsk || suggest.isPending}>
          {suggest.isPending ? "Writing..." : "Write it for me"}
        </Button>
        <Button variant="secondary" onClick={() => setIsOpen(false)}>
          Write it myself
        </Button>
      </div>
    </form>
  );
}

function describeUsesLeft(usesLeft: number): string {
  if (usesLeft === 0) {
    return "You've used all your AI helps for today.";
  }
  return `${countWithWord(usesLeft, ["AI help", "AI helps"])} left today.`;
}
