import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { fakeApi, type FakeAnswers } from "../test/fakeApi";
import { renderApp } from "../test/renderApp";
import { sampleMe, samplePage } from "../test/sampleData";

const LOGGED_IN: FakeAnswers = { "GET /api/me": { status: 200, body: sampleMe() } };

type BackLinkCase = {
  path: string;
  linkName: string;
  href: string;
  answers: FakeAnswers;
};

// Pages that sit one level under another page, and where their "Back to ..." link goes. The room,
// account settings and security pages need more fake answers, so they test theirs in their own files.
const BACK_LINK_CASES: BackLinkCase[] = [
  { path: "/login", linkName: "Back to home", href: "/", answers: {} },
  { path: "/signup", linkName: "Back to home", href: "/", answers: {} },
  { path: "/forgot-password", linkName: "Back to login", href: "/login", answers: {} },
  { path: "/join/OINK42", linkName: "Back to home", href: "/", answers: {} },
  { path: "/terms", linkName: "Back to home", href: "/", answers: {} },
  { path: "/privacy", linkName: "Back to home", href: "/", answers: {} },
  { path: "/rules", linkName: "Back to home", href: "/", answers: {} },
  { path: "/help", linkName: "Back to home", href: "/", answers: {} },
  {
    path: "/explore",
    linkName: "Back to home",
    href: "/",
    answers: { ...LOGGED_IN, "GET /api/rooms/public": { status: 200, body: samplePage([]) } },
  },
  { path: "/rooms/new", linkName: "Back to home", href: "/", answers: LOGGED_IN },
];

describe("BackLink", () => {
  it.each(BACK_LINK_CASES)("$path has a link to $href", async ({ path, linkName, href, answers }) => {
    fakeApi(answers);

    renderApp(path);

    expect(await screen.findByRole("link", { name: linkName })).toHaveAttribute("href", href);
  });
});
