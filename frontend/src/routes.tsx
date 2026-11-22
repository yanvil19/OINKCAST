import type { RouteObject } from "react-router";

import { AppLayout } from "./components/AppLayout";
import { AccountSettingsPage } from "./features/account/AccountSettingsPage";
import { SecuritySettingsPage } from "./features/account/SecuritySettingsPage";
import { ForgotPasswordPage } from "./features/auth/ForgotPasswordPage";
import { LoginPage } from "./features/auth/LoginPage";
import { RequireLogin } from "./features/auth/RequireLogin";
import { ResetPasswordPage } from "./features/auth/ResetPasswordPage";
import { SignupPage } from "./features/auth/SignupPage";
import { TwoFactorLoginPage } from "./features/auth/TwoFactorLoginPage";
import { VerifyEmailPage } from "./features/auth/VerifyEmailPage";
import { HelpPage } from "./features/legal/HelpPage";
import { PrivacyPage } from "./features/legal/PrivacyPage";
import { RulesPage } from "./features/legal/RulesPage";
import { TermsPage } from "./features/legal/TermsPage";
import { WelcomePage } from "./features/onboarding/WelcomePage";
import { ProfilePage } from "./features/profile/ProfilePage";
import { ExplorePage } from "./features/rooms/ExplorePage";
import { CreateRoomPage } from "./features/rooms/CreateRoomPage";
import { JoinPage } from "./features/rooms/JoinPage";
import { RoomPage } from "./features/rooms/RoomPage";
import { RoomSettingsPage } from "./features/rooms/RoomSettingsPage";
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
          { path: "login/2fa", element: <TwoFactorLoginPage /> },
          { path: "signup", element: <SignupPage /> },
          { path: "forgot-password", element: <ForgotPasswordPage /> },
          // The links in the verification and reset emails (HEADLESS_FRONTEND_URLS in the backend settings).
          { path: "verify-email/:key", element: <VerifyEmailPage /> },
          { path: "reset-password/:key", element: <ResetPasswordPage /> },
          { path: "welcome", element: <WelcomePage /> },
          // Legal and help pages: no login needed, and open before the welcome step (WelcomeStepGate).
          { path: "terms", element: <TermsPage /> },
          { path: "privacy", element: <PrivacyPage /> },
          { path: "rules", element: <RulesPage /> },
          { path: "help", element: <HelpPage /> },
          // Invite links: visitors see how to log in first, so no RequireLogin.
          { path: "join/:code", element: <JoinPage /> },
          {
            // Pages for logged-in players only: visitors go to /login.
            element: <RequireLogin />,
            children: [
              { path: "explore", element: <ExplorePage /> },
              { path: "rooms/new", element: <CreateRoomPage /> },
              { path: "rooms/:roomId", element: <RoomPage /> },
              { path: "rooms/:roomId/settings", element: <RoomSettingsPage /> },
              { path: "profile", element: <ProfilePage /> },
              { path: "settings/account", element: <AccountSettingsPage /> },
              { path: "settings/security", element: <SecuritySettingsPage /> },
              {
                path: "admin",
                // Separate code chunks, so players never download the admin pages (FRONTEND.md section 20).
                lazy: async () => {
                  const { AdminArea } = await import("./features/admin/AdminArea");
                  return { Component: AdminArea };
                },
                children: [
                  {
                    index: true,
                    lazy: async () => {
                      const { AdminDashboardPage } = await import("./features/admin/AdminDashboardPage");
                      return { Component: AdminDashboardPage };
                    },
                  },
                  {
                    path: "users",
                    lazy: async () => {
                      const { AdminUsersPage } = await import("./features/admin/AdminUsersPage");
                      return { Component: AdminUsersPage };
                    },
                  },
                  {
                    path: "users/:userId",
                    lazy: async () => {
                      const { AdminUserPage } = await import("./features/admin/AdminUserPage");
                      return { Component: AdminUserPage };
                    },
                  },
                  {
                    path: "moderation",
                    lazy: async () => {
                      const { ModerationPage } = await import("./features/admin/ModerationPage");
                      return { Component: ModerationPage };
                    },
                  },
                  {
                    path: "audit-log",
                    lazy: async () => {
                      const { AuditLogPage } = await import("./features/admin/AuditLogPage");
                      return { Component: AuditLogPage };
                    },
                  },
                  {
                    path: "settings",
                    lazy: async () => {
                      const { SystemSettingsPage } = await import("./features/admin/SystemSettingsPage");
                      return { Component: SystemSettingsPage };
                    },
                  },
                  {
                    path: "admins",
                    lazy: async () => {
                      const { AdminTeamPage } = await import("./features/admin/AdminTeamPage");
                      return { Component: AdminTeamPage };
                    },
                  },
                ],
              },
            ],
          },
          { path: "*", element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
