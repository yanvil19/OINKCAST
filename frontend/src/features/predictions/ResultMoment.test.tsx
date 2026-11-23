import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { MyPick } from "../../api/predictions";
import { fakeApi } from "../../test/fakeApi";
import { latestSocket } from "../../test/fakeWebSocket";
import { renderApp } from "../../test/renderApp";
import { sampleMe, samplePage, samplePrediction, sampleRoomDetail } from "../../test/sampleData";

const SERVER_TIME = "2026-11-20T12:00:00Z";

/** Room 7 with "Will the movie start on time?" (Yes 21, No 22), where my pick is `myPick`. */
async function openRoomWithMyPick(myPick: MyPick | null) {
  fakeApi({
    "GET /api/me": { status: 200, body: sampleMe() },
    "GET /api/rooms/7": { status: 200, body: sampleRoomDetail() },
    "GET /api/rooms/7/members": { status: 200, body: samplePage([]) },
    "GET /api/rooms/7/predictions": {
      status: 200,
      body: samplePage([samplePrediction({ my_pick: myPick })]),
    },
  });
  renderApp("/rooms/7");
  await screen.findByRole("article", { name: "Will the movie start on time?" });
  const socket = latestSocket();
  socket.open();
  return socket;
}

function resolvedEvent(correctAnswerId: number, wasRefunded = false) {
  return {
    type: "prediction_resolved",
    kind: "question",
    prediction_id: 11,
    correct_answer_id: correctAnswerId,
    was_refunded: wasRefunded,
    server_time: SERVER_TIME,
  };
}

describe("ResultMoment", () => {
  it("celebrates when my pick was correct", async () => {
    const socket = await openRoomWithMyPick({ answer_id: 21, amount: 20, reward: null });

    socket.receive(resolvedEvent(21));

    const title = await screen.findByText("You called it!");
    expect(title.parentElement).toHaveTextContent("Will the movie start on time?");
  });

  it("shows the sad piggy when my pick was wrong", async () => {
    const socket = await openRoomWithMyPick({ answer_id: 22, amount: 20, reward: null });

    socket.receive(resolvedEvent(21));

    expect(await screen.findByText("Not this time.")).toBeInTheDocument();
    expect(screen.queryByText("You called it!")).not.toBeInTheDocument();
  });

  it("stays quiet when everyone got their coins back", async () => {
    const socket = await openRoomWithMyPick({ answer_id: 21, amount: 20, reward: null });

    socket.receive(resolvedEvent(21, true));

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText("You called it!")).not.toBeInTheDocument();
    expect(screen.queryByText("Not this time.")).not.toBeInTheDocument();
  });

  it("stays quiet for predictions I didn't pick on", async () => {
    const socket = await openRoomWithMyPick(null);

    socket.receive(resolvedEvent(21));

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText("You called it!")).not.toBeInTheDocument();
    expect(screen.queryByText("Not this time.")).not.toBeInTheDocument();
  });
});
