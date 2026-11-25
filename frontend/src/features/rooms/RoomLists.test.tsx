import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { fakeApi } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { sampleMe, samplePage, sampleRoomCard, sampleRoomDetail } from "../../test/sampleData";

const PLAYER_ANSWER = { status: 200, body: sampleMe() };

describe("Your rooms on the home page", () => {
  it("lists my rooms with my role, privacy and members", async () => {
    fakeApi({
      "GET /api/me": PLAYER_ANSWER,
      "GET /api/rooms/mine": {
        status: 200,
        body: samplePage([
          sampleRoomCard({ id: 1, name: "Movie night", my_role: "owner", member_count: 3, member_limit: 10 }),
          sampleRoomCard({ id: 2, name: "Office league", my_role: "mod", visibility: "public" }),
        ]),
      },
    });

    renderApp("/");

    const roomList = await screen.findByRole("list", { name: "Your rooms" });
    const movieNight = within(roomList).getByRole("link", { name: /Movie night/ });
    expect(movieNight).toHaveAttribute("href", "/rooms/1");
    expect(within(movieNight).getByText("Owner")).toBeInTheDocument();
    expect(within(movieNight).getByText("Private")).toBeInTheDocument();
    expect(within(movieNight).getByText("3 / 10")).toBeInTheDocument();
    const officeLeague = within(roomList).getByRole("link", { name: /Office league/ });
    expect(within(officeLeague).getByText("Mod")).toBeInTheDocument();
    expect(within(officeLeague).getByText("Public")).toBeInTheDocument();
  });

  it("says what to do when I'm not in any rooms", async () => {
    fakeApi({ "GET /api/me": PLAYER_ANSWER });

    renderApp("/");

    expect(await screen.findByText(/You're not in any rooms yet/)).toBeInTheDocument();
  });
});

describe("ExplorePage", () => {
  it("searches public rooms by name once the player stops typing", async () => {
    const sentRequests = fakeApi({
      "GET /api/me": PLAYER_ANSWER,
      "GET /api/rooms/public": (request) => {
        if (request.query.get("search") === "film") {
          return {
            status: 200,
            body: samplePage([sampleRoomCard({ id: 3, name: "Film club", my_role: null })]),
          };
        }
        return {
          status: 200,
          body: samplePage([sampleRoomCard({ id: 4, name: "Board games", my_role: null })]),
        };
      },
    });
    const { user } = renderApp("/explore");

    expect(await screen.findByText("Board games")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Search rooms"), "film");

    expect(await screen.findByText("Film club")).toBeInTheDocument();
    expect(screen.queryByText("Board games")).not.toBeInTheDocument();
    const searches = sentRequests.filter((request) => request.path === "/api/rooms/public");
    // Only the first load and the finished word: no request for "f", "fi" or "fil".
    expect(searches.map((request) => request.query.get("search"))).toEqual([null, "film"]);
  });

  it("pages through the public rooms, and starts over for a new search", async () => {
    fakeApi({
      "GET /api/me": PLAYER_ANSWER,
      "GET /api/rooms/public": (request) => {
        const page = Number(request.query.get("page"));
        const search = request.query.get("search") ?? "all";
        const room = sampleRoomCard({ id: page, name: `Room ${search} ${page}`, my_role: null });
        return { status: 200, body: samplePage([room], { page, page_size: 10, count: 25 }) };
      },
    });
    const { user, router } = renderApp("/explore");
    await screen.findByText("Room all 1");

    await user.click(screen.getByRole("button", { name: "Page 3" }));
    expect(await screen.findByText("Room all 3")).toBeInTheDocument();
    expect(router.state.location.search).toBe("?page=3");
    await user.type(screen.getByLabelText("Search rooms"), "film");

    expect(await screen.findByText("Room film 1")).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 3")).toBeInTheDocument();
  });

  it("opens the page and the search in the address", async () => {
    fakeApi({
      "GET /api/me": PLAYER_ANSWER,
      "GET /api/rooms/public": (request) => {
        const page = Number(request.query.get("page"));
        const search = request.query.get("search") ?? "all";
        const room = sampleRoomCard({ id: page, name: `Room ${search} ${page}`, my_role: null });
        return { status: 200, body: samplePage([room], { page, page_size: 10, count: 25 }) };
      },
    });

    renderApp("/explore?search=film&page=2");

    expect(await screen.findByText("Room film 2")).toBeInTheDocument();
    expect(screen.getByLabelText("Search rooms")).toHaveValue("film");
  });

  it("joins a public room and opens it", async () => {
    const sentRequests = fakeApi({
      "GET /api/me": PLAYER_ANSWER,
      "GET /api/rooms/public": {
        status: 200,
        body: samplePage([sampleRoomCard({ id: 3, name: "Film club", my_role: null, visibility: "public" })]),
      },
      "POST /api/rooms/3/join": { status: 200, body: sampleRoomDetail({ id: 3, name: "Film club" }) },
      "GET /api/rooms/3": { status: 200, body: sampleRoomDetail({ id: 3, name: "Film club" }) },
      "GET /api/rooms/3/members": { status: 200, body: samplePage([]) },
      "GET /api/rooms/3/predictions": { status: 200, body: samplePage([]) },
    });
    const { user, router } = renderApp("/explore");

    await user.click(await screen.findByRole("button", { name: "Join Film club" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Film club" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/rooms/3");
    expect(sentRequests.some((request) => request.path === "/api/rooms/3/join")).toBe(true);
  });

  it("shows Full instead of Join when a room has no space, and Joined for rooms I'm in", async () => {
    fakeApi({
      "GET /api/me": PLAYER_ANSWER,
      "GET /api/rooms/public": {
        status: 200,
        body: samplePage([
          sampleRoomCard({ id: 3, name: "Film club", my_role: null, member_count: 10, member_limit: 10 }),
          sampleRoomCard({ id: 4, name: "Board games", my_role: "member" }),
        ]),
      },
    });

    renderApp("/explore");

    expect(await screen.findByRole("button", { name: "Full" })).toBeDisabled();
    expect(screen.getByText("Joined")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Join/ })).not.toBeInTheDocument();
  });
});
