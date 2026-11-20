import type { RouteObject } from "react-router";

import { AppLayout } from "./components/AppLayout";
import { ErrorPage } from "./pages/ErrorPage";
import { HomePage } from "./pages/HomePage";
import { NotFoundPage } from "./pages/NotFoundPage";

/**
 * Every page of the app (the full list is in FRONTEND.md section 3).
 * Kept apart from App.tsx so tests can load the same routes into a memory router.
 */
export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    // Only used if the layout itself breaks: then the error page shows on its own.
    errorElement: <ErrorPage />,
    children: [
      {
        // A page that breaks shows the error page inside the layout, so the header and footer stay.
        errorElement: <ErrorPage />,
        children: [
          { index: true, element: <HomePage /> },
          { path: "*", element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
