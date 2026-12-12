# Oinkcast lessons learned

This log keeps the context behind project corrections so the next person or coding agent can recognize the same mistake.

## Recording a lesson

Search for the feature and symptom first. Update an existing entry when the same issue recurs. For a new entry, use a searchable heading and record three things:

- **What happened.** Describe the observed behavior or the assumption that led to a misunderstanding.
- **Expected behavior.** State what should happen and under which conditions. For a design correction, capture the user's actual preference and where it applies. Mark open questions as **Open** until the intended behavior is confirmed.
- **How to check.** Link the relevant test, spec, or decision, or give a short manual check for visual work. Update the entry when the fix is verified. If a later decision changes the rule, mark the old guidance as superseded and point to the new decision.

## Hosting decisions should compare platform capabilities

The user asked for a neutral comparison of Cloudflare Pages and Render, then confirmed the split between Pages for the frontend and Render for the backend. Explain the decision using live room updates, database transactions, scheduling, and operating costs. Existing implementation choices and migration effort should stay out of the rationale.

**How to check.** Read the [hosting decision](md-files/HOSTING-DECISION.md) alongside the [hosting setup](md-files/HOSTING.md).

## Production checks and email delivery

The local deployment check failed with `mail.E001` when the project fell back to the console email backend. Setting a placeholder `BREVO_API_KEY` made the configuration check pass with only `security.W004` for Django's HSTS setting. A passing configuration check confirms that the email backend is selected. Delivery still needs a real Brevo key, a verified sender, and a test of sign-up and password reset on the hosted site.

**How to check.** Run `python manage.py check --deploy` with the production environment, then follow the [email setup and launch checks](md-files/HOSTING.md).

On the first live sign-up, Brevo logged both `Sent` and `Error` for the verification message. The Senders list contained the account's Gmail address, but not the `no-reply@oinkcast.site` address set in Render. Authenticate the domain and add the exact `DEFAULT_FROM_EMAIL` address in Brevo. Use the delivery status and error history to verify the send.

## Render database switches and production secret keys

After updating `DATABASE_URL`, the Render deploy applied Django's initial migrations again. This confirms the credentials worked for that deploy and indicates that the target database did not already have Django's migration history. When an earlier deployment has data, check which Neon branch contains that data before switching the connection string. A healthy endpoint on the new database does not establish that the old data came with it.

The same deploy reported `security.W009` for `SECRET_KEY`. Generate a long, random value locally, put it directly in Render, and redeploy. Replacing the key can invalidate existing sessions and signed links.

**How to check.** Confirm the migration output and check `/api/landing` after the deploy. Verify the expected tables and any existing data on the intended Neon branch. Check that the next deployment no longer reports `security.W009`.

## Pages API URL and browser security headers

Oinkcast registered `oinkcast.site`. The Pages preview built with a placeholder HTTPS API URL, while its Content Security Policy still allowed the earlier `api.oinkcast.com` hostname. When switching to the live API, set Pages `VITE_API_URL` to `https://api.oinkcast.site` and deploy the matching `_headers` file. The policy needs the new host for API requests, room WebSockets, and social sign-in form submissions.

**How to check.** Build the frontend with the live API URL, check `dist/_headers`, then verify sign-in and live room updates on the custom domain. [Pages setup](md-files/HOSTING.md)

## Minigames and overdue refunds

An unattended Pig Race could end two ways. Opening its room played the round, while running the overdue refund command first cancelled it. A round in an active room must play once picks close, even after the overdue threshold. The maintenance command plays due rounds before refunding forgotten questions. Deleted rooms still follow their refund rules.

**How to check.** Run `test_refund_command_plays_overdue_minigames_and_refunds_questions`. It puts an overdue race and an overdue question in one room and checks the outcome of each. [Minigame tests](backend/apps/minigames/tests.py)

## Live rooms and the first WebSocket subscription

A room could miss picks between its initial HTTP snapshot and its first successful subscription. The client used to refresh only if an earlier connection had opened. Refresh when the server sends `connected`, including on the first subscription. Discard a pending snapshot that started before that confirmation.

**How to check.** The live-room tests cover both a failed first connection and an old prediction request that returns after the subscription succeeds. [Live-room tests](frontend/src/features/rooms/RoomLiveUpdates.test.tsx)

## Frontend tests and parallel workers

Six full-page tests failed in a three-worker run and passed in isolation. Several exceeded timing limits while rendering or waiting for a lazy route. When investigating a similar failure, rerun it alone and then repeat the suite at the original worker count. An isolated pass alone did not verify the fix here.

**How to check.** From `frontend`, run `npm test -- --maxWorkers=3`. The worker limit and test timeout are in the [Vitest configuration](frontend/vite.config.ts). UI query waits are configured in the [test setup](frontend/src/test/setup.ts).

## Background pixel art uses the grid's own cells

The first version put separate sprites over a coarse grid. The user clarified that clouds, pigs, coins and gifts must be drawn by filling cells of the same grid. Use square cells close to the landing page world map's size, keep the contrast low, and fade the shapes between cell-aligned positions. Reduced motion keeps the filled cells still.

**How to check.** Open the landing page in both themes and check that the art lines up with the grid on desktop and mobile. Watch a shape fade and reappear at another grid position, then enable reduced motion to verify that the cells stay still. [Style guide](md-files/STYLES.md#10-animation-and-motion--v1)

## Buttons use small corner radii

The site used capsule corners on action buttons and some toggles. The user wants the controls to read as rectangles with slightly softened corners. Use a 6px radius for standard buttons, button links, and bordered choices. Use a 4px radius for the individual buttons in segmented controls and the theme toggle.

On mouse hover, morph the button face and its border into a pixelated capsule, then reverse the effect on exit. Equal steps in both directions made the corners read as diagonal cuts. Use uneven steps to trace the rounded ends. Keep the hit area and focus outline steady while the shape changes.

**How to check.** Check a primary button, a prediction choice, the theme toggle, and a pagination control. Check the corners of both the group and its selected button. [Style guide](md-files/STYLES.md)
