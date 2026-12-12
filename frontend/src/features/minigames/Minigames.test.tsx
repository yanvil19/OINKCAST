import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PIG_FART_KEY, type MinigameInfo, type MinigameReplay, type PigFartState } from "../../api/minigames";
import type { Prediction } from "../../api/predictions";
import { fakeApi, type FakeAnswers, type SentRequest } from "../../test/fakeApi";
import { latestSocket } from "../../test/fakeWebSocket";
import { renderApp } from "../../test/renderApp";
import { sampleMe, samplePage, samplePrediction, sampleRoomDetail } from "../../test/sampleData";

const SERVER_TIME = "2026-11-20T12:00:00Z";
const PIG_RACE_QUESTION = "Which pig crosses the finish line first?";

const PIG_SPLASH_QUESTION = "Which pig overflows its glass first?";

const PIG_RACE_INFO: MinigameInfo = {
  key: "pig_race",
  name: "Pig race",
  description: "Pigs with their own genes race to the finish line.",
  min_entrants: 2,
  max_entrants: 6,
  default_entrants: 4,
};

const PIG_SPLASH_INFO: MinigameInfo = {
  key: "pig_splash",
  name: "Pig splash",
  description: "Pigs in floaties drop into glasses of water, all at once.",
  min_entrants: 2,
  max_entrants: 6,
  default_entrants: 4,
};

const ORDINARY_PIG: Record<string, string> = {
  body_length: "normal",
  belly: "round",
  leg_length: "normal",
  leg_thickness: "normal",
  leg_slope: "straight",
  head_size: "normal",
  snout: "normal",
  ears: "floppy",
  eyes: "dots",
  tail: "curl",
  coat: "bubblegum",
  pattern: "none",
  pattern_color: "grape",
};

const ORDINARY_FLOATIE_PIG: Record<string, string> = {
  belly: "round",
  head_size: "normal",
  leg_length: "normal",
  floatie_size: "normal",
  floatie_style: "stripes",
  floatie_color: "lemon",
  snout: "normal",
  ears: "pointy",
  eyes: "dots",
  coat: "bubblegum",
  pattern: "none",
  pattern_color: "grape",
};

/** Two pigs: Sir Truffles (answer 41) and Lady Pudding (answer 42). */
function samplePigRace(overrides: Partial<Prediction> = {}): Prediction {
  return samplePrediction({
    id: 31,
    kind: "minigame",
    question: PIG_RACE_QUESTION,
    rules: "The race decides the result.",
    answers: [
      { id: 41, text: "Sir Truffles", order: 0, total_coins: 30, picker_count: 1 },
      { id: 42, text: "Lady Pudding", order: 1, total_coins: 20, picker_count: 1 },
    ],
    total_coin_pool: 50,
    minigame: {
      id: 51,
      game: "pig_race",
      entrants: [
        { answer_id: 41, traits: { ...ORDINARY_PIG, leg_length: "tall" } },
        { answer_id: 42, traits: ORDINARY_PIG },
      ],
      is_played: false,
      played_at: null,
    },
    ...overrides,
  });
}

/** The same race after it was run: Lady Pudding crossed the line first, and I picked her. */
function samplePlayedPigRace(): Prediction {
  const openRace = samplePigRace();
  return samplePigRace({
    status: "resolved",
    is_locked: true,
    correct_answer_id: 42,
    resolved_at: "2026-11-20T13:00:05Z",
    my_pick: { answer_id: 42, amount: 20, reward: 50 },
    minigame: {
      id: 51,
      game: "pig_race",
      entrants: (openRace.minigame?.entrants ?? []).map((entrant) => ({
        ...entrant,
        traits: { ...entrant.traits, energy: "quick_start", focus: "curious" },
      })),
      is_played: true,
      played_at: "2026-11-20T13:00:05Z",
    },
  });
}

function sampleReplay(): MinigameReplay {
  return {
    round_id: 51,
    game: "pig_race",
    outcome: {
      track_length: 1_000,
      steps_per_second: 10,
      finish_order: [1, 0],
      frames: [
        [0, 0],
        [400, 500],
        [700, 1_000],
        [1_000, 1_000],
      ],
      pauses: [{ pig_index: 0, kind: "sniff", start_step: 1, end_step: 2 }],
    },
    prediction: samplePlayedPigRace(),
  };
}

/** Two pigs with floaties: Sir Truffles (answer 41) and Lady Pudding (answer 42). */
function samplePigSplash(overrides: Partial<Prediction> = {}): Prediction {
  return samplePigRace({
    question: PIG_SPLASH_QUESTION,
    rules: "The splash decides the result.",
    minigame: {
      id: 52,
      game: "pig_splash",
      entrants: [
        { answer_id: 41, traits: { ...ORDINARY_FLOATIE_PIG, belly: "chubby", floatie_size: "tiny" } },
        { answer_id: 42, traits: ORDINARY_FLOATIE_PIG },
      ],
      is_played: false,
      played_at: null,
    },
    ...overrides,
  });
}

/** The same splash after it was played: Sir Truffles overflowed its glass first. */
function samplePlayedPigSplash(): Prediction {
  const openSplash = samplePigSplash();
  return samplePigSplash({
    status: "resolved",
    is_locked: true,
    correct_answer_id: 41,
    resolved_at: "2026-11-20T13:00:05Z",
    minigame: {
      id: 52,
      game: "pig_splash",
      entrants: (openSplash.minigame?.entrants ?? []).map((entrant) => ({
        ...entrant,
        traits: { ...entrant.traits, leak: "fast", kicks: "very_wriggly", thirst: "not_thirsty" },
      })),
      is_played: true,
      played_at: "2026-11-20T13:00:05Z",
    },
  });
}

function sampleSplashReplay(): MinigameReplay {
  return {
    round_id: 52,
    game: "pig_splash",
    outcome: {
      brim_level: 1_000,
      start_level: 600,
      steps_per_second: 10,
      overflow_pig_index: 0,
      frames: [
        [
          [600, 0, 100],
          [600, 0, 100],
        ],
        [
          [850, 70, 80],
          [760, 50, 90],
        ],
        [
          [1_000, 95, 60],
          [790, 55, 85],
        ],
      ],
      actions: [{ pig_index: 0, kind: "kick", start_step: 1, end_step: 2 }],
      drips: [[1, 2], [2]],
    },
    prediction: samplePlayedPigSplash(),
  };
}

type Setup = {
  activePredictions?: () => Prediction[];
  pastPredictions?: () => Prediction[];
  extraAnswers?: FakeAnswers;
};

/** Room 7, where I'm a mod. */
function roomAnswers({
  activePredictions = () => [],
  pastPredictions = () => [],
  extraAnswers = {},
}: Setup = {}): FakeAnswers {
  return {
    "GET /api/me": { status: 200, body: sampleMe() },
    "GET /api/rooms/7": { status: 200, body: sampleRoomDetail({ my_role: "mod" }) },
    "GET /api/rooms/7/members": { status: 200, body: samplePage([]) },
    "GET /api/rooms/7/predictions": (request) => {
      if (request.query.get("state") === "past") {
        return { status: 200, body: samplePage(pastPredictions()) };
      }
      return { status: 200, body: samplePage(activePredictions()) };
    },
    "GET /api/minigames": { status: 200, body: [PIG_RACE_INFO, PIG_SPLASH_INFO] },
    "GET /api/predictions/31/replay": { status: 200, body: sampleReplay() },
    ...extraAnswers,
  };
}

function preferReducedMotion() {
  const deviceMatchMedia = window.matchMedia;
  window.matchMedia = (query: string) => ({
    ...deviceMatchMedia(query),
    matches: query === "(prefers-reduced-motion: reduce)",
  });
}

function countActiveListLoads(sentRequests: SentRequest[]): number {
  return sentRequests.filter(
    (request) => request.path === "/api/rooms/7/predictions" && request.query.get("state") === "active",
  ).length;
}

function samplePigFart(overrides: Partial<Prediction> = {}): Prediction {
  const answers = [
    { id: 61, text: "Player slot 1", order: 0, total_coins: 0, picker_count: 0 },
    { id: 62, text: "Player slot 2", order: 1, total_coins: 0, picker_count: 0 },
  ];
  return samplePrediction({
    id: 35,
    kind: "minigame",
    question: "Pig Fart",
    answers,
    minigame: {
      id: 55,
      game: PIG_FART_KEY,
      entrants: answers.map((answer) => ({ answer_id: answer.id, traits: {} })),
      is_played: false,
      played_at: null,
    },
    ...overrides,
  });
}

describe("Pig Fart", () => {
  it("shows a newly available minigame when the chooser is reopened", async () => {
    const games = [PIG_RACE_INFO, PIG_SPLASH_INFO];
    fakeApi(roomAnswers({
      extraAnswers: {
        "GET /api/minigames": () => ({ status: 200, body: games }),
      },
    }));
    const { user } = renderApp("/rooms/7");
    const openChooser = await screen.findByRole("button", { name: "Minigames" });
    await user.click(openChooser);
    const firstChooser = await screen.findByRole("dialog", { name: "Minigames" });
    await within(firstChooser).findByText("Game 1 of 2");
    expect(within(firstChooser).getByText("Pig race")).toBeInTheDocument();
    await user.click(within(firstChooser).getByRole("button", { name: "Close" }));

    games.push({
      ...PIG_RACE_INFO,
      key: PIG_FART_KEY,
      name: "Pig Fart",
      max_entrants: 8,
    });
    await user.click(openChooser);

    await screen.findByText("Game 1 of 3");
    await user.click(screen.getByRole("button", { name: "Previous minigame" }));

    expect(screen.getByText("Pig Fart")).toBeInTheDocument();
    expect(screen.getByText("Game 3 of 3")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next minigame" }));
    expect(screen.getByText("Pig race")).toBeInTheDocument();
  });

  it("shows how many players can join and offers a clear join action", async () => {
    fakeApi(roomAnswers({ activePredictions: () => [samplePigFart()] }));
    renderApp("/rooms/7");

    const card = await screen.findByRole("article", { name: "Pig Fart" });
    const join = within(card).getByRole("button", { name: /Join\s*0\/2 players joined/ });
    expect(join).toBeEnabled();
    expect(join).toHaveClass("w-full", "min-h-22", "font-pixel", "pixel-panel");
    expect(within(card).queryByText("Player slot 1")).not.toBeInTheDocument();
  });

  it("sends the current tap count when the current player taps the pig", async () => {
    preferReducedMotion();
    let game: Extract<PigFartState, { status: "playing" }> = {
      status: "playing",
      server_time: SERVER_TIME,
      players: { 1: "oinker", 2: "sunny_lemon" },
      safe_players: [],
      current_player_id: 1,
      dice_roll: 2,
      taps_left: 2,
      tap_count: 0,
      next_automatic_tap_at: "2026-11-20T12:00:10Z",
      is_automatic: false,
    };
    const requests = fakeApi(roomAnswers({
      activePredictions: () => [samplePigFart({ is_locked: true })],
      extraAnswers: {
        "GET /api/predictions/35/pig-fart": () => ({ status: 200, body: game }),
        "POST /api/predictions/35/pig-fart/tap": () => {
          game = { ...game, taps_left: 1, tap_count: 1 };
          return { status: 200, body: game };
        },
      },
    }));
    const { user } = renderApp("/rooms/7");
    const card = await screen.findByRole("article", { name: "Pig Fart" });

    await user.click(await within(card).findByRole("button", { name: "Tap the pig" }));

    expect(await within(card).findByText(/1 taps? left/)).toBeInTheDocument();
    expect(requests.find((request) => request.path.endsWith("/pig-fart/tap"))?.body).toEqual({ tap_count: 0 });
  });
});

describe("Starting a minigame", () => {
  it("starts a pig race with the number of pigs and timer the mod chose", async () => {
    let isStarted = false;
    const sentRequests = fakeApi(
      roomAnswers({
        activePredictions: () => (isStarted ? [samplePigRace()] : []),
        extraAnswers: {
          "POST /api/rooms/7/minigames": () => {
            isStarted = true;
            return { status: 200, body: samplePigRace() };
          },
        },
      }),
    );
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "Minigames" }));
    const dialog = await screen.findByRole("dialog", { name: "Minigames" });
    expect(within(dialog).getByText("Pig race")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("radio", { name: "3" }));
    await user.click(within(dialog).getByRole("radio", { name: "10 minutes" }));
    await user.click(within(dialog).getByRole("button", { name: "Start the race" }));

    expect(await screen.findByRole("article", { name: PIG_RACE_QUESTION })).toBeInTheDocument();
    const start = sentRequests.find((request) => request.path === "/api/rooms/7/minigames");
    expect(start?.body).toEqual({ game: "pig_race", entrant_count: 3, timer_seconds: 600 });
  });

  it("starts a pig splash when the mod chooses it", async () => {
    let isStarted = false;
    const sentRequests = fakeApi(
      roomAnswers({
        activePredictions: () => (isStarted ? [samplePigSplash()] : []),
        extraAnswers: {
          "POST /api/rooms/7/minigames": () => {
            isStarted = true;
            return { status: 200, body: samplePigSplash() };
          },
        },
      }),
    );
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "Minigames" }));
    const dialog = await screen.findByRole("dialog", { name: "Minigames" });
    await user.click(within(dialog).getByRole("button", { name: "Next minigame" }));
    expect(within(dialog).getByText("Pig splash")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("radio", { name: "5" }));
    await user.click(within(dialog).getByRole("radio", { name: "10 minutes" }));
    await user.click(within(dialog).getByRole("button", { name: "Start the splash" }));

    expect(await screen.findByRole("article", { name: PIG_SPLASH_QUESTION })).toBeInTheDocument();
    const start = sentRequests.find((request) => request.path === "/api/rooms/7/minigames");
    expect(start?.body).toEqual({ game: "pig_splash", entrant_count: 5, timer_seconds: 600 });
  });

  it("is only for the room's owner and mods", async () => {
    fakeApi({
      ...roomAnswers(),
      "GET /api/rooms/7": { status: 200, body: sampleRoomDetail({ my_role: "member" }) },
    });
    renderApp("/rooms/7");

    await screen.findByRole("heading", { name: "Predictions" });
    expect(screen.queryByRole("button", { name: "Minigames" })).not.toBeInTheDocument();
  });
});

describe("A pig race on its card", () => {
  it("shows each pig and what's special about its body", async () => {
    fakeApi(roomAnswers({ activePredictions: () => [samplePigRace()] }));
    renderApp("/rooms/7");

    const card = await screen.findByRole("article", { name: PIG_RACE_QUESTION });
    const pigs = within(card).getByRole("list", { name: "The pigs" });
    expect(within(pigs).getByText("Sir Truffles")).toBeInTheDocument();
    expect(within(pigs).getByText("Tall legs")).toBeInTheDocument();
    expect(within(pigs).getByText("An ordinary pig")).toBeInTheDocument();
  });

  it("has no 'Give the result' for mods, because the race decides", async () => {
    fakeApi(roomAnswers({ activePredictions: () => [samplePigRace()] }));
    renderApp("/rooms/7");

    const card = await screen.findByRole("article", { name: PIG_RACE_QUESTION });
    expect(within(card).getByRole("button", { name: "Lock Voting" })).toBeInTheDocument();
    expect(within(card).queryByRole("button", { name: "Give the result" })).not.toBeInTheDocument();
  });

  it("asks the server to run the race soon after picks close", async () => {
    const lockedRace = samplePigRace({ is_locked: true, locks_at: "2026-11-20T11:59:00Z" });
    const sentRequests = fakeApi(roomAnswers({ activePredictions: () => [lockedRace] }));
    renderApp("/rooms/7");

    const card = await screen.findByRole("article", { name: PIG_RACE_QUESTION });
    expect(within(card).getByText("Picks are closed. The race starts in a moment.")).toBeInTheDocument();
    expect(countActiveListLoads(sentRequests)).toBe(1);
    await waitFor(() => expect(countActiveListLoads(sentRequests)).toBe(2), { timeout: 3_000 });
  });

  it("plays the race back from 'Watch the race' once it's over", async () => {
    preferReducedMotion();
    fakeApi(roomAnswers({ pastPredictions: () => [samplePlayedPigRace()] }));
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "Past" }));
    const card = await screen.findByRole("article", { name: PIG_RACE_QUESTION });
    expect(within(card).getAllByText("Starts fast and stops to sniff now and then.")).toHaveLength(2);
    await user.click(within(card).getByRole("button", { name: "Watch the race" }));

    const dialog = await screen.findByRole("dialog", { name: "The race" });
    expect(
      await within(dialog).findByText("Lady Pudding crossed the finish line first!"),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("1st")).toBeInTheDocument();
    expect(within(dialog).getByText("2nd")).toBeInTheDocument();
  });
});

describe("A pig splash on its card", () => {
  it("shows each pig and what changes how deep it floats", async () => {
    fakeApi(roomAnswers({ activePredictions: () => [samplePigSplash()] }));
    renderApp("/rooms/7");

    const card = await screen.findByRole("article", { name: PIG_SPLASH_QUESTION });
    const pigs = within(card).getByRole("list", { name: "The pigs" });
    expect(within(pigs).getByText("Sir Truffles")).toBeInTheDocument();
    expect(within(pigs).getByText("Chubby, tiny floatie")).toBeInTheDocument();
    expect(within(pigs).getByText("An ordinary pig")).toBeInTheDocument();
  });

  it("plays the splash back from 'Watch the splash' once it's over", async () => {
    preferReducedMotion();
    fakeApi(
      roomAnswers({
        pastPredictions: () => [samplePlayedPigSplash()],
        extraAnswers: { "GET /api/predictions/31/replay": { status: 200, body: sampleSplashReplay() } },
      }),
    );
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "Past" }));
    const card = await screen.findByRole("article", { name: PIG_SPLASH_QUESTION });
    expect(within(card).getAllByText("Leaks fast, kicks a lot, never sips.")).toHaveLength(2);
    await user.click(within(card).getByRole("button", { name: "Watch the splash" }));

    const dialog = await screen.findByRole("dialog", { name: "The splash" });
    expect(await within(dialog).findByText("Sir Truffles overflowed its glass first!")).toBeInTheDocument();
    const glasses = within(dialog).getByRole("list", { name: "Glasses" });
    const [firstGlass, secondGlass] = within(glasses).getAllByRole("listitem");
    expect(firstGlass).toHaveTextContent("Overflowed");
    expect(secondGlass).not.toHaveTextContent("Overflowed");
  });

  it("skips to the overflow", async () => {
    fakeApi(
      roomAnswers({
        pastPredictions: () => [samplePlayedPigSplash()],
        extraAnswers: { "GET /api/predictions/31/replay": { status: 200, body: sampleSplashReplay() } },
      }),
    );
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "Past" }));
    await user.click(await screen.findByRole("button", { name: "Watch the splash" }));
    const dialog = await screen.findByRole("dialog", { name: "The splash" });
    expect(within(dialog).queryByText("Overflowed")).not.toBeInTheDocument();
    await user.click(await within(dialog).findByRole("button", { name: "Skip to the end" }));

    expect(within(dialog).getByText("Overflowed")).toBeInTheDocument();
    expect(within(dialog).getByText("Sir Truffles overflowed its glass first!")).toBeInTheDocument();
  });

  it("says when a splash can't be played back, and still lets the player go on", async () => {
    const unreadableReplay = { ...sampleSplashReplay(), outcome: { frames: [] } };
    fakeApi(
      roomAnswers({
        pastPredictions: () => [samplePlayedPigSplash()],
        extraAnswers: { "GET /api/predictions/31/replay": { status: 200, body: unreadableReplay } },
      }),
    );
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "Past" }));
    await user.click(await screen.findByRole("button", { name: "Watch the splash" }));

    const dialog = await screen.findByRole("dialog", { name: "The splash" });
    expect(
      await within(dialog).findByText(
        "This splash can't be shown here, but its result is on the prediction.",
      ),
    ).toBeInTheDocument();
  });
});

describe("Watching a race live", () => {
  it("plays the race for everyone in the room, then shows how my pick did", async () => {
    fakeApi(roomAnswers({ activePredictions: () => [samplePigRace()] }));
    const { user } = renderApp("/rooms/7");
    await screen.findByRole("article", { name: PIG_RACE_QUESTION });
    const socket = latestSocket();
    socket.open();

    socket.receive({
      type: "prediction_resolved",
      prediction_id: 31,
      kind: "minigame",
      correct_answer_id: 42,
      was_refunded: false,
      server_time: SERVER_TIME,
    });

    const dialog = await screen.findByRole("dialog", { name: "The race" });
    expect(screen.queryByText("You called it!")).not.toBeInTheDocument();
    await user.click(await within(dialog).findByRole("button", { name: "Skip to the end" }));
    expect(within(dialog).getByText("Lady Pudding crossed the finish line first!")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(await screen.findByText("You called it!")).toBeInTheDocument();
  });
});
