import type { RouteObject } from "react-router";

import { AppLayout } from "./components/AppLayout";
import { LoginPage } from "./features/auth/LoginPage";
import { SignupPage } from "./features/auth/SignupPage";
import { VerifyEmailPage } from "./features/auth/VerifyEmailPage";
import { WelcomePage } from "./features/onboarding/WelcomePage";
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
          { path: "login", element: <LoginPage /> },
          { path: "signup", element: <SignupPage /> },
          // The link in the verification email (HEADLESS_FRONTEND_URLS in the backend settings).
          { path: "verify-email/:key", element: <VerifyEmailPage /> },
          { path: "welcome", element: <WelcomePage /> },
          {
            path: "admin",
            // A separate code chunk, so players never download the admin pages (FRONTEND.md section 20).
            lazy: async () => {
              const { AdminDashboardPage } = await import("./features/admin/AdminDashboardPage");
              return { Component: AdminDashboardPage };
            },
          },
          { path: "*", element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
