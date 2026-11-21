import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SLOW_REQUEST_MILLISECONDS } from "../hooks/useIsServerSlow";
import { fakeApi, NOT_LOGGED_IN_ANSWER, type FakeAnswer } from "../test/fakeApi";
import { renderApp } from "../test/renderApp";
import { WAKING_UP_MESSAGE } from "./Loader";

// Long enough for the loader to show up, with room to spare on a busy test machine.
const WAIT_FOR_LOADER_MILLISECONDS = SLOW_REQUEST_MILLISECONDS + 2000;

describe("ServerWakeUpLoader", () => {
  it(
    "shows the sleepy piggy while the server is slow to answer, then hides it",
    async () => {
      let answerNow: (answer: FakeAnswer) => void = () => {};
      fakeApi({
        "GET /api/me": () => new Promise<FakeAnswer>((resolve) => (answerNow = resolve)),
      });

      renderApp("/");

      expect(
        await screen.findByText(WAKING_UP_MESSAGE, {}, { timeout: WAIT_FOR_LOADER_MILLISECONDS }),
      ).toBeInTheDocument();

      answerNow(NOT_LOGGED_IN_ANSWER);

      await waitFor(() => expect(screen.queryByText(WAKING_UP_MESSAGE)).not.toBeInTheDocument());
      expect(screen.getByRole("heading", { name: "Welcome to Oinkcast" })).toBeInTheDocument();
    },
    WAIT_FOR_LOADER_MILLISECONDS + 5000,
  );

  it("stays hidden when the server answers quickly", async () => {
    renderApp("/");

    expect(await screen.findByRole("heading", { name: "Welcome to Oinkcast" })).toBeInTheDocument();
    expect(screen.queryByText(WAKING_UP_MESSAGE)).not.toBeInTheDocument();
  });
});
