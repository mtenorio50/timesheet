# 08 — reminders

Labels: enhancement, ready-for-agent

## Parent

famiglia/timesheet-app/contract.md

## What to build

The evening nudge. The mobile app registers for push notifications (Expo push tokens, stored per
user, refreshed on sign-in, removed on sign-out/deactivation). A scheduled server job runs at the
reminder time from settings (interpreted in Pacific/Auckland) each weekday and sends a push to
every active worker who has no entry — worked or leave — for today. Tapping the notification
opens the app on today's entry form. Workers who logged time or leave, deactivated users, and
users without a registered token are skipped. The job is idempotent per day (re-runs don't
double-send).

Covers user stories 9 and 10.

## Acceptance criteria

- [ ] Mobile app obtains and registers a push token after sign-in (with OS permission handled gracefully, including denial).
- [ ] A scheduled job runs at the configured reminder time NZT on weekdays; changing the setting changes when it fires without redeploy.
- [ ] Only active workers with no entry (worked or leave) for today in Pacific/Auckland receive the push (decision logic unit/integration tested with a test clock; delivery provider stubbed in tests).
- [ ] Re-running the job the same day sends no duplicate notifications (idempotency test).
- [ ] Tokens are removed on sign-out and ignored for deactivated users.
- [ ] Tapping the notification deep-links to today's entry screen.

## Blocked by

05-admin-roster-and-settings
