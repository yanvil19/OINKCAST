import { QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";

import { createQueryClient } from "./queryClient";
import { routes } from "./routes";

// One server-data cache and one router for the whole app, made once when the app loads.
const queryClient = createQueryClient();
const router = createBrowserRouter(routes);

/** The top of the app: the server-data cache (TanStack Query) around the pages (React Router). */
export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
