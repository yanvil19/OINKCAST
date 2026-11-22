import { apiRequest } from "./client";
import type { Me } from "./me";

// Field names match the server's JSON (BACKEND.md section 4, "Accounts").

/** Whether a username is free and allowed, for the live hint in the welcome step. */
export type UsernameCheck = {
  available: boolean;
  /** Why not, as a code (e.g. "username_taken"), or null when it's free. */
  reason: string | null;
  /** Ready to show, e.g. "That name is free!". */
  message: string;
};

/** What the welcome step sends. Username, age and country are only used the first time. */
export type WelcomeStepAnswers = {
  username: string | null;
  age_confirmed: boolean;
  terms_accepted: boolean;
  /** Optional: an ISO code like "PH", or "" to not share one. */
  country: string;
};

export type WelcomeStepResult = {
  /** The welcome coins given now: 0 when the player only accepted new Terms. */
  welcome_coins_given: number;
  me: Me;
};

/** Ask whether a username is free and allowed. */
export function checkUsername(username: string): Promise<UsernameCheck> {
  const query = new URLSearchParams({ username });
  return apiRequest<UsernameCheck>(`/api/me/username-check?${query.toString()}`);
}

/** Finish the welcome step: username, age, Terms and country. Gives the welcome coins the first time. */
export function finishWelcomeStep(answers: WelcomeStepAnswers): Promise<WelcomeStepResult> {
  return apiRequest<WelcomeStepResult>("/api/me/onboarding", { method: "POST", body: answers });
}
