import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";

import { createQueryClient } from "../queryClient";
import { routes } from "../routes";

/**
 * Render the whole app (layout and every route) at an address, with an empty query cache.
 * Returns `user` for clicking and typing, and `router` for checking the current address.
 */
export function renderApp(path: string) {
  // Failed requests show their error right away in tests, instead of retrying.
  const queryClient = createQueryClient({ queries: { retry: false } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const user = userEvent.setup();

  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  return { user, router };
}
