import { act, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Member, RoomDetail } from "../../api/rooms";
import { fakeApi, type FakeAnswers, type SentRequest } from "../../test/fakeApi";
import { FakeWebSocket, latestSocket } from "../../test/fakeWebSocket";
import { renderApp } from "../../test/renderApp";
import {
  sampleMe,
  sampleMember,
  samplePage,
  samplePrediction,
  sampleRoomDetail,
} from "../../test/sampleData";

const SERVER_TIME = "2026-11-20T12:00:00Z";
const LOST_CONNECTION = 1006;
const CONNECTED = { type: "connected", room_id: 7, server_time: SERVER_TIME };
const NOT_A_MEMBER = 4403;
const TOO_MANY_OPEN_TABS = 4429;
// The first retry waits 1 to 1.5 seconds.
const RETRY_WAIT = { timeout: 3_000 };
const A_SHORT_WHILE_MILLISECONDS = 5_000;
const A_LONG_WHILE_MILLISECONDS = 31_000;

type Setup = {
  room?: RoomDetail;
  members?: () => Member[];
  extraAnswers?: FakeAnswers;
};

/** Room 7 (a member, 4 of 10 people) with one open prediction: Yes 30 coins, No 10. */
function roomAnswers({
  room = sampleRoomDetail(),
  members = () => [sampleMember()],
  extraAnswers = {},
}: Setup = {}): FakeAnswers {
  return {
    "GET /api/me": { status: 200, body: sampleMe() },
    "GET /api/rooms/7": { status: 200, body: room },
    "GET /api/rooms/7/members": () => ({ status: 200, body: samplePage(members()) }),
    "GET /api/rooms/7/predictions": { status: 200, body: samplePage([samplePrediction()]) },
    ...extraAnswers,
  };
}

function countRequests(sentRequests: SentRequest[], method: string, path: string): number {
  return sentRequests.filter((request) => request.method === method && request.path === path).length;
}

function setPageVisibility(visibility: DocumentVisibilityState) {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue(visibility);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

/** The player locks their phone or opens another app, and comes back later. */
function leavePageFor(milliseconds: number) {
  vi.useFakeTimers({ toFake: ["Date"] });
  setPageVisibility("hidden");
  vi.setSystemTime(Date.now() + milliseconds);
  setPageVisibility("visible");
}

function comeBackOnline() {
  act(() => {
    window.dispatchEvent(new Event("online"));
  });
}

async function openRoomWithLiveUpdates() {
  const rendered = renderApp("/rooms/7");
  const card = await screen.findByRole("article", { name: "Will the movie start on time?" });
  const socket = latestSocket();
  socket.open();
  return { ...rendered, card, socket };
}

describe("Live room updates", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("connects members to the room's socket, but not visitors", async () => {
    fakeApi(roomAnswers());
    await openRoomWithLiveUpdates();

    expect(latestSocket().url).toMatch(/^ws:\/\/[^/]+\/ws\/rooms\/7\/$/);
  });

  it("doesn't connect visitors of a public room", async () => {
    fakeApi(roomAnswers({ room: sampleRoomDetail({ visibility: "public", my_role: null }) }));

    renderApp("/rooms/7");

    await screen.findByRole("article", { name: "Will the movie start on time?" });
    expect(FakeWebSocket.createdSockets).toHaveLength(0);
  });

  it("shows new totals when someone picks", async () => {
    fakeApi(roomAnswers());
    const { card, socket } = await openRoomWithLiveUpdates();

    socket.receive({
      type: "pick_made",
      prediction_id: 11,
      answers: [
        { id: 21, total_coins: 30, picker_count: 2 },
        { id: 22, total_coins: 50, picker_count: 3 },
      ],
      server_time: SERVER_TIME,
    });

    expect(await within(card).findByText("50 coins")).toBeInTheDocument();
    expect(within(card).getByText("3 votes [60%]")).toBeInTheDocument();
    expect(within(card).getByText("2 votes [40%]")).toBeInTheDocument();
    expect(within(card).getByText(/Coin pool/)).toHaveTextContent("80");
  });

  it("keeps the countdown running when a vote updates the cached totals", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    fakeApi(roomAnswers());
    const { card, socket } = await openRoomWithLiveUpdates();

    act(() => vi.advanceTimersByTime(30_000));
    expect(within(card).getByText("Starts in 59m 30s")).toBeInTheDocument();

    socket.receive({
      type: "pick_made",
      prediction_id: 11,
      answers: [{ id: 22, total_coins: 50, picker_count: 3 }],
      server_time: "2026-11-20T12:00:30Z",
    });

    expect(await within(card).findByText("50 coins")).toBeInTheDocument();
    expect(within(card).getByText("Starts in 59m 30s")).toBeInTheDocument();
  });

  it("shows that a prediction is waiting for a result when a mod starts it early", async () => {
    fakeApi(roomAnswers());
    const { card, socket } = await openRoomWithLiveUpdates();

    socket.receive({
      type: "prediction_locked",
      prediction_id: 11,
      locks_at: "2026-11-20T11:59:00Z",
      server_time: SERVER_TIME,
    });

    expect(await within(card).findByText("Waiting for result")).toBeInTheDocument();
    expect(within(card).queryByLabelText("Coins")).not.toBeInTheDocument();
  });

  it("loads the predictions and my balance again after a result", async () => {
    const sentRequests = fakeApi(roomAnswers());
    const { socket } = await openRoomWithLiveUpdates();
    const balanceChecksBefore = countRequests(sentRequests, "GET", "/api/me");

    socket.receive({
      type: "prediction_resolved",
      prediction_id: 11,
      kind: "question",
      correct_answer_id: 21,
      was_refunded: false,
      server_time: SERVER_TIME,
    });

    await waitFor(() => {
      expect(countRequests(sentRequests, "GET", "/api/me")).toBeGreaterThan(balanceChecksBefore);
    });
  });

  it("counts new members and loads the member list again", async () => {
    let members = [sampleMember()];
    fakeApi(roomAnswers({ members: () => members }));
    const { socket } = await openRoomWithLiveUpdates();
    const memberList = screen.getByRole("region", { name: "Members" });
    await within(memberList).findByText("sunny_lemon");

    members = [sampleMember(), sampleMember({ user: { id: 3, username: "mochi_bun", avatar_url: null } })];
    socket.receive({
      type: "member_joined",
      member: { id: 3, username: "mochi_bun", avatar_url: null },
      member_count: 5,
      server_time: SERVER_TIME,
    });

    expect(await within(memberList).findByText("5 / 10")).toBeInTheDocument();
    expect(await within(memberList).findByText("mochi_bun")).toBeInTheDocument();
  });

  it("goes home when the room is deleted", async () => {
    fakeApi(roomAnswers());
    const { socket } = await openRoomWithLiveUpdates();

    socket.receive({ type: "room_deleted", room_id: 7, server_time: SERVER_TIME });

    expect(await screen.findByText("This room was closed.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Welcome back, oinker" })).toBeInTheDocument();
  });

  it("reconnects after losing the connection, then loads the room again", async () => {
    const sentRequests = fakeApi(roomAnswers());
    const { socket } = await openRoomWithLiveUpdates();
    const roomLoadsBefore = countRequests(sentRequests, "GET", "/api/rooms/7");

    socket.closeFromServer(LOST_CONNECTION);

    expect(screen.getByText("Live updates paused. Trying to reconnect...")).toBeInTheDocument();
    await waitFor(() => expect(FakeWebSocket.createdSockets).toHaveLength(2), RETRY_WAIT);
    latestSocket().open();
    latestSocket().receive(CONNECTED);
    expect(screen.queryByText("Live updates paused. Trying to reconnect...")).not.toBeInTheDocument();
    await waitFor(() => {
      expect(countRequests(sentRequests, "GET", "/api/rooms/7")).toBeGreaterThan(roomLoadsBefore);
    });
  });

  it("loads changes missed before the first successful subscription", async () => {
    let question = "Will the movie start on time?";
    fakeApi(
      roomAnswers({
        extraAnswers: {
          "GET /api/rooms/7/predictions": () => ({
            status: 200,
            body: samplePage([samplePrediction({ question })]),
          }),
        },
      }),
    );
    renderApp("/rooms/7");
    await screen.findByRole("article", { name: question });

    latestSocket().closeFromServer(LOST_CONNECTION);
    question = "Which movie will play next?";
    comeBackOnline();
    latestSocket().open();
    expect(screen.getByText("Live updates paused. Trying to reconnect...")).toBeInTheDocument();
    latestSocket().receive(CONNECTED);

    expect(await screen.findByRole("article", { name: question })).toBeInTheDocument();
  });

  it("discards a prediction list that started loading before the server confirmed the subscription", async () => {
    const oldList = { status: 200, body: samplePage([samplePrediction()]) };
    const newQuestion = "Which movie will play next?";
    const newList = { status: 200, body: samplePage([samplePrediction({ question: newQuestion })]) };
    let releaseOldList = () => {};
    const pending = new Promise<void>((resolve) => {
      releaseOldList = resolve;
    });
    const predictions = vi
      .fn()
      .mockImplementationOnce(() => pending.then(() => oldList))
      .mockResolvedValue(newList);
    fakeApi(roomAnswers({ extraAnswers: { "GET /api/rooms/7/predictions": predictions } }));
    renderApp("/rooms/7");
    await waitFor(() => expect(predictions).toHaveBeenCalled());

    latestSocket().open();
    latestSocket().receive(CONNECTED);
    await screen.findByRole("article", { name: newQuestion });
    await act(async () => releaseOldList());

    expect(screen.getByRole("article", { name: newQuestion })).toBeInTheDocument();
  });

  it("connects again when a phone wakes up after a while, and loads the room again", async () => {
    const sentRequests = fakeApi(roomAnswers());
    const { socket } = await openRoomWithLiveUpdates();
    const roomLoadsBefore = countRequests(sentRequests, "GET", "/api/rooms/7");

    leavePageFor(A_LONG_WHILE_MILLISECONDS);

    expect(socket.isClosedByPage).toBe(true);
    expect(FakeWebSocket.createdSockets).toHaveLength(2);
    latestSocket().open();
    latestSocket().receive(CONNECTED);
    await waitFor(() => {
      expect(countRequests(sentRequests, "GET", "/api/rooms/7")).toBeGreaterThan(roomLoadsBefore);
    });
  });

  it("keeps the connection after a quick look at another app", async () => {
    fakeApi(roomAnswers());
    const { socket } = await openRoomWithLiveUpdates();

    leavePageFor(A_SHORT_WHILE_MILLISECONDS);

    expect(socket.isClosedByPage).toBe(false);
    expect(FakeWebSocket.createdSockets).toHaveLength(1);
  });

  it("doesn't wait for the next try when the player comes back to the page", async () => {
    fakeApi(roomAnswers());
    const { socket } = await openRoomWithLiveUpdates();

    socket.closeFromServer(LOST_CONNECTION);
    leavePageFor(A_SHORT_WHILE_MILLISECONDS);

    expect(FakeWebSocket.createdSockets).toHaveLength(2);
  });

  it("connects again when the phone is back online", async () => {
    fakeApi(roomAnswers());
    const { socket } = await openRoomWithLiveUpdates();

    comeBackOnline();

    expect(socket.isClosedByPage).toBe(true);
    expect(FakeWebSocket.createdSockets).toHaveLength(2);
  });

  it("ignores the old connection ending after a new one started", async () => {
    fakeApi(roomAnswers());
    const { socket } = await openRoomWithLiveUpdates();

    comeBackOnline();
    latestSocket().open();
    socket.closeFromServer(LOST_CONNECTION);

    expect(screen.queryByText("Live updates paused. Trying to reconnect...")).not.toBeInTheDocument();
  });

  it("closes the socket when leaving the room, once a socket still connecting opens", async () => {
    fakeApi(roomAnswers());
    const { router } = renderApp("/rooms/7");
    await screen.findByRole("article", { name: "Will the movie start on time?" });
    const socket = latestSocket();

    await act(() => router.navigate("/"));
    expect(socket.isClosedByPage).toBe(false);
    socket.open();

    expect(socket.isClosedByPage).toBe(true);
  });

  it("tries again after too many open tabs, once the player comes back to the page", async () => {
    fakeApi(roomAnswers());
    const { socket } = await openRoomWithLiveUpdates();

    socket.closeFromServer(TOO_MANY_OPEN_TABS);
    leavePageFor(A_LONG_WHILE_MILLISECONDS);

    expect(FakeWebSocket.createdSockets).toHaveLength(2);
  });

  it("stops trying when the server says no", async () => {
    fakeApi(roomAnswers());
    const { socket } = await openRoomWithLiveUpdates();

    socket.closeFromServer(NOT_A_MEMBER);

    expect(screen.queryByText("Live updates paused. Trying to reconnect...")).not.toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 1_600));
    comeBackOnline();
    leavePageFor(A_LONG_WHILE_MILLISECONDS);
    expect(FakeWebSocket.createdSockets).toHaveLength(1);
  });
});
