import { screen, waitFor } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { Me } from "../../api/me";
import { fakeApi, NOT_LOGGED_IN_ANSWER, type SentRequest } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { sampleMe, sampleNewPlayer } from "../../test/sampleData";

const ONBOARDING_REQUEST = "POST /api/me/onboarding";
const USERNAME_CHECK_REQUEST = "GET /api/me/username-check";
const WELCOME_COINS = 100;

const AGE_CHECKBOX_NAME = "I'm at least 18 years old";
const TERMS_CHECKBOX_NAME = "I agree to the Terms of Service and Community Rules";

/** The server's "is it free?" answer: only "oinkmaster" is taken. */
function usernameCheckAnswer(request: SentRequest) {
  if (request.query.get("username") === "oinkmaster") {
    return {
      status: 200,
      body: {
        available: false,
        reason: "username_taken",
        message: "That username is taken. Try another one!",
      },
    };
  }
  return { status: 200, body: { available: true, reason: null, message: "That name is free!" } };
}

/**
 * A fake server for a new player: /api/me says the welcome step isn't done until the
 * onboarding request is sent, which gives the welcome coins.
 */
function fakeNewPlayerServer(newPlayer: Me = sampleNewPlayer()): SentRequest[] {
  let me = newPlayer;
  return fakeApi({
    "GET /api/me": () => ({ status: 200, body: me }),
    [USERNAME_CHECK_REQUEST]: usernameCheckAnswer,
    [ONBOARDING_REQUEST]: () => {
      const welcomeCoinsGiven = newPlayer.onboarding.needs_age_confirmation ? WELCOME_COINS : 0;
      me = sampleMe({ username: "piglet_pro", balance: welcomeCoinsGiven });
      return { status: 200, body: { welcome_coins_given: welcomeCoinsGiven, me } };
    },
  });
}

async function fillInWelcomeStep(user: UserEvent, username: string) {
  await user.type(await screen.findByLabelText("Username"), username);
  await user.click(screen.getByRole("checkbox", { name: AGE_CHECKBOX_NAME }));
  await user.click(screen.getByRole("checkbox", { name: TERMS_CHECKBOX_NAME }));
}

describe("WelcomePage", () => {
  it("sends players who haven't finished the welcome step to it from other pages", async () => {
    fakeNewPlayerServer();

    const { router } = renderApp("/");

    await waitFor(() => expect(router.state.location.pathname).toBe("/welcome"));
    expect(await screen.findByRole("heading", { name: "Welcome to Oinkcast!" })).toBeInTheDocument();
  });

  it("lets players read the legal pages before finishing the welcome step", async () => {
    fakeNewPlayerServer();

    const { router } = renderApp("/terms");

    // The profile link appears once the server has said who is logged in.
    await screen.findByRole("link", { name: "Your profile" });
    expect(router.state.location.pathname).toBe("/terms");
  });

  it("lets players open a link from an email before finishing the welcome step", async () => {
    // The key in the link would be lost in a redirect to /welcome.
    fakeApi({
      "GET /api/me": { status: 200, body: sampleNewPlayer() },
      "GET /_allauth/browser/v1/auth/password/reset": {
        status: 200,
        body: { status: 200, data: { user: { id: 5, email: "new-oinker@example.com" } } },
      },
    });

    const { router } = renderApp("/reset-password/5-didcrj-f8847e70e0ea71ffcb70a0a17a3a5a03");

    expect(await screen.findByRole("heading", { name: "Pick a new password" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/reset-password/5-didcrj-f8847e70e0ea71ffcb70a0a17a3a5a03");
  });

  it("lets a player on the wrong account log out, since the profile page only opens after this step", async () => {
    let isLoggedIn = true;
    fakeApi({
      "GET /api/me": () => (isLoggedIn ? { status: 200, body: sampleNewPlayer() } : NOT_LOGGED_IN_ANSWER),
      "DELETE /_allauth/browser/v1/auth/session": () => {
        isLoggedIn = false;
        return { status: 401, body: { status: 401, data: { flows: [] }, meta: { is_authenticated: false } } };
      },
    });
    const { user, router } = renderApp("/welcome");

    await user.click(await screen.findByRole("button", { name: "Log out" }));

    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/login");
  });

  it("tells the player whether the username is free once they stop typing", async () => {
    const sentRequests = fakeNewPlayerServer();
    const { user } = renderApp("/welcome");

    await user.type(await screen.findByLabelText("Username"), "piglet_pro");

    expect(await screen.findByText("That name is free!")).toBeInTheDocument();
    const checkedUsernames = sentRequests
      .filter((request) => request.path === "/api/me/username-check")
      .map((request) => request.query.get("username"));
    // Asked once for the whole name, not once per letter.
    expect(checkedUsernames).toEqual(["piglet_pro"]);
  });

  it("finishes the welcome step and shows the welcome coins dropping into the piggy", async () => {
    const sentRequests = fakeNewPlayerServer();
    const { user, router } = renderApp("/welcome");
    await fillInWelcomeStep(user, "piglet_pro");

    await user.click(screen.getByRole("button", { name: "Let's go!" }));

    expect(await screen.findByRole("heading", { name: "You got 100 welcome coins!" })).toBeInTheDocument();
    const onboardingRequest = sentRequests.find((request) => request.path === "/api/me/onboarding");
    expect(onboardingRequest?.body).toEqual({
      username: "piglet_pro",
      age_confirmed: true,
      terms_accepted: true,
      country: "",
    });

    await user.click(screen.getByRole("link", { name: "Continue" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
  });

  it("sends the country the player chose, and says what it's for", async () => {
    const sentRequests = fakeNewPlayerServer();
    const { user } = renderApp("/welcome");
    await fillInWelcomeStep(user, "piglet_pro");

    const countryField = screen.getByLabelText("Country (optional)");
    expect(countryField).toHaveValue("");
    expect(countryField).toHaveAccessibleDescription(/never shows your exact location/);
    await user.selectOptions(countryField, "Philippines");
    await user.click(screen.getByRole("button", { name: "Let's go!" }));

    await screen.findByRole("heading", { name: "You got 100 welcome coins!" });
    const onboardingRequest = sentRequests.find((request) => request.path === "/api/me/onboarding");
    expect(onboardingRequest?.body).toMatchObject({ country: "PH" });
  });

  it("shows the server's message when the username is taken", async () => {
    fakeApi({
      "GET /api/me": { status: 200, body: sampleNewPlayer() },
      [USERNAME_CHECK_REQUEST]: usernameCheckAnswer,
      [ONBOARDING_REQUEST]: {
        status: 400,
        body: { code: "username_taken", message: "That username is taken. Try another one!", details: {} },
      },
    });
    const { user } = renderApp("/welcome");
    await fillInWelcomeStep(user, "oinkmaster");

    await user.click(screen.getByRole("button", { name: "Let's go!" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("That username is taken. Try another one!");
  });

  it("only asks for the age and Terms when the player picked a username at sign-up", async () => {
    const signupNewcomer = sampleNewPlayer({
      username: "piglet_pro",
      onboarding: { ...sampleNewPlayer().onboarding, needs_username: false },
    });
    const sentRequests = fakeNewPlayerServer(signupNewcomer);
    const { user } = renderApp("/welcome");

    expect(
      await screen.findByText("Confirm your age and accept the Terms, and you're in."),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Username")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Country (optional)")).not.toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: AGE_CHECKBOX_NAME }));
    await user.click(screen.getByRole("checkbox", { name: TERMS_CHECKBOX_NAME }));
    await user.click(screen.getByRole("button", { name: "Let's go!" }));

    expect(await screen.findByRole("heading", { name: "You got 100 welcome coins!" })).toBeInTheDocument();
    const onboardingRequest = sentRequests.find((request) => request.path === "/api/me/onboarding");
    expect(onboardingRequest?.body).toEqual({
      username: null,
      age_confirmed: true,
      terms_accepted: true,
      country: "",
    });
  });

  it("asks for another username, starting on the sign-up country, when Piggy refuses the one picked at sign-up", async () => {
    let me = sampleNewPlayer({
      username: "rude_pig",
      country: "PH",
      onboarding: { ...sampleNewPlayer().onboarding, needs_username: false },
    });
    let onboardingTries = 0;
    const sentRequests = fakeApi({
      "GET /api/me": () => ({ status: 200, body: me }),
      [USERNAME_CHECK_REQUEST]: usernameCheckAnswer,
      [ONBOARDING_REQUEST]: () => {
        onboardingTries += 1;
        if (onboardingTries === 1) {
          // Like the real server: the refused name is let go, and the account is back on a placeholder.
          me = sampleNewPlayer({ country: "PH" });
          return {
            status: 400,
            body: {
              code: "content_flagged",
              message: "Piggy thinks this might break the Community Rules. Try rewording it?",
              details: {},
            },
          };
        }
        me = sampleMe({ username: "kind_pig", country: "PH", balance: WELCOME_COINS });
        return { status: 200, body: { welcome_coins_given: WELCOME_COINS, me } };
      },
    });
    const { user } = renderApp("/welcome");
    await user.click(await screen.findByRole("checkbox", { name: AGE_CHECKBOX_NAME }));
    await user.click(screen.getByRole("checkbox", { name: TERMS_CHECKBOX_NAME }));
    await user.click(screen.getByRole("button", { name: "Let's go!" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Try rewording it?");
    expect(await screen.findByText("Pick a username and you're in.")).toBeInTheDocument();
    expect(screen.getByLabelText("Country (optional)")).toHaveValue("PH");
    await user.type(screen.getByLabelText("Username"), "kind_pig");
    await user.click(screen.getByRole("button", { name: "Let's go!" }));

    expect(await screen.findByRole("heading", { name: "You got 100 welcome coins!" })).toBeInTheDocument();
    const onboardingRequests = sentRequests.filter((request) => request.path === "/api/me/onboarding");
    expect(onboardingRequests.map((request) => request.body)).toMatchObject([
      { username: null, country: "" },
      { username: "kind_pig", country: "PH" },
    ]);
  });

  it("only asks for the new Terms when the Terms changed, then goes on without coins", async () => {
    const playerWithOldTerms = sampleMe({
      onboarding: { ...sampleMe().onboarding, needs_onboarding: true, needs_terms: true },
    });
    const sentRequests = fakeNewPlayerServer(playerWithOldTerms);
    const { user, router } = renderApp("/welcome");

    await user.click(await screen.findByRole("checkbox", { name: TERMS_CHECKBOX_NAME }));

    expect(screen.getByRole("heading", { name: "Our Terms changed" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Username")).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: AGE_CHECKBOX_NAME })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Let's go!" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    const onboardingRequest = sentRequests.find((request) => request.path === "/api/me/onboarding");
    expect(onboardingRequest?.body).toEqual({
      username: null,
      age_confirmed: false,
      terms_accepted: true,
      country: "",
    });
  });

  it("opens the Terms and Community Rules in a new tab", async () => {
    fakeNewPlayerServer();

    renderApp("/welcome");

    const termsLink = await screen.findByRole("link", { name: "Terms of Service" });
    expect(termsLink).toHaveAttribute("href", "/terms");
    expect(termsLink).toHaveAttribute("target", "_blank");
    expect(screen.getByRole("link", { name: "Community Rules" })).toHaveAttribute("target", "_blank");
  });

  it("sends visitors who aren't logged in to the login page", async () => {
    fakeApi();

    const { router } = renderApp("/welcome");

    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
  });
});
