# Contract: timesheet-app (v1)

Source: [sit-down.md](sit-down.md) · Glossary: [CONTEXT.md](../../CONTEXT.md) · 2026-07-07

## Problem Statement

Royal Glass (NZ, crew under 15) tracks worked hours informally — workers report time in/out and
pay is processed from that in Xero, with no shared system of record. Hours arrive late, get
mis-remembered, and payroll re-keys everything into Xero each fortnight. Workers have no easy way
to log time from the field; admin has no single place to review, correct, and hand hours to
payroll.

## Solution

A Royal Glass internal timesheet system: workers log a simple daily entry (time in, time out,
notes — date auto-set to today) or mark a day as leave, from an Android/iOS app. Entries are
editable all fortnight, then lock. An admin uses a web dashboard to see everyone's fortnight,
correct anything in any period, and download a Xero Payroll NZ-ready CSV for the pay period. An
evening reminder nudges workers who haven't logged today.

## User Stories

1. As a worker, I want to log today's time in and time out in a few taps, so that recording my day takes seconds.
2. As a worker, I want the date to default to today, so that I can't accidentally log against the wrong day.
3. As a worker, I want to add a note to my entry, so that context (site, task, anomaly) travels with my hours.
4. As a worker, I want to see my computed hours as I enter times, so that I can spot typos immediately.
5. As a worker, I want to edit or add an entry for any day in the current pay period, so that forgetting a day is fixable without asking anyone.
6. As a worker, I want days in past pay periods to be visibly locked, so that I know why I can't change them and who to ask (admin).
7. As a worker, I want to mark a day as annual leave, sick, public holiday, or unpaid, so that my fortnight is complete without faking hours.
8. As a worker, I want to see my current fortnight at a glance (days logged, days missing, total hours), so that I know I'm payroll-ready.
9. As a worker, I want a push reminder in the evening if I haven't logged today, so that I don't fall behind.
10. As a worker, I want the reminder to stay quiet on days I've already logged or marked as leave, so that it never nags pointlessly.
11. As a worker, I want to sign in with my email and password and stay signed in, so that daily logging is frictionless.
12. As a worker, I want to reset my password by email, so that a forgotten password doesn't need an admin.
13. As a worker, I want a clear error when the app can't reach the server, so that I know to retry rather than assume my entry saved.
14. As a worker, I want only my own entries visible to me, so that my colleagues' hours stay private.
15. As an admin, I want to see all workers' entries for a selected pay period, so that fortnightly review happens in one place.
16. As an admin, I want to see which workers have incomplete days in the period, so that I can chase gaps before payroll.
17. As an admin, I want to create, edit, or delete any entry in any period, so that corrections and late additions are always possible.
18. As an admin, I want to download a CSV for a pay period shaped for Xero Payroll NZ timesheet import, so that payroll is an upload, not re-keying.
19. As an admin, I want per-worker totals for the period (worked hours + paid-leave hours), so that I can sanity-check before exporting.
20. As an admin, I want to create worker accounts (name, email, role) and deactivate ones who leave, so that the roster stays closed and current.
21. As an admin, I want to configure the pay-period anchor date, so that the app's fortnights match Royal Glass's actual pay cycle.
22. As an admin, I want to configure standard day hours (default 8) and the reminder time, so that policy changes don't need code changes.
23. As an admin, I want to enable break deduction later (adds a break-minutes field; hours = out − in − break), so that a policy change is a toggle, not a rebuild.
24. As an admin, I want to log my own time like any worker, so that I don't need a second account.
25. As an admin, I want deactivated workers' historical entries preserved and exportable, so that past payroll stays auditable.

## Implementation Decisions

- **Monorepo, two apps, one backend.** `apps/web`: Next.js (TypeScript) serving the admin
  dashboard UI and *all* API routes. `apps/mobile`: Expo/React Native (TypeScript) consuming that
  API. Shared `packages/core` for domain types and pure domain logic. Database: **Neon Postgres**
  via **Drizzle ORM**. Auth: **Better Auth** (email/password, admin-created accounts, email
  reset), sessions usable from both web and mobile (bearer token for mobile).
- **Single API seam.** The mobile app and admin dashboard both go through the Next.js API; no
  client touches the database directly. Authorization is enforced server-side on every route
  (role + ownership + lock rule) — never trusted from the client.
- **Pure domain core.** Pay-period math (anchor date → period boundaries, current period,
  locked?), hours computation, leave-hours rules, and Xero CSV shaping are pure functions in
  `packages/core` with no I/O — the second (unit) test seam.
- **Timezone rule.** All "today", period-boundary, and lock decisions computed in
  Pacific/Auckland regardless of device or server timezone. Dates stored as calendar dates
  (not timestamps) for entry days; times stored as local wall-clock times.
- **Data model (decision-rich sketch):**
  - `users`: id, name, email, role (worker|admin), active, auth fields (Better Auth-managed).
  - `entries`: id, user_id, date (unique per user), kind (worked|annual_leave|sick|public_holiday|unpaid),
    time_in, time_out, break_minutes (nullable), notes, created_at, updated_at, updated_by.
    One row per user per day; worked rows require time_in < time_out; leave rows have no times.
  - `settings`: singleton company row — anchor_date, standard_day_hours (default 8),
    break_deduction_enabled (default false), reminder_time (default 17:00 NZT).
  - Hours are always derived, never stored.
- **Lock rule enforced at the API**, not the UI: workers may write only to dates inside the
  current pay period; admins may write anywhere. UI reflects the same rule for honesty.
- **Deactivation, not deletion**, for users; entry deletes are real deletes but admin-only outside
  the current period (worker can delete own current-period entries).
- **Export** is a server-generated CSV per pay period targeting the Xero Payroll NZ timesheet
  import template; exact column set verified against current Xero docs during the export slice.
  Paid leave rows export as standard_day_hours against the appropriate leave earnings label;
  unpaid leave exports as zero-hour informational rows only if Xero's template tolerates them,
  else omitted (decision finalized in that slice against real Xero docs).
- **Reminders** via Expo push notifications, triggered by a scheduled server job (cron) that at
  the configured NZ time finds workers with no entry for today and sends pushes. Token
  registration happens at mobile sign-in.
- **No approval workflow, no clock-punch, no GPS, no job tagging, no offline queue** — see Out of
  Scope.

## Testing Decisions

- **Primary seam — API integration tests**: exercise routes as a client would (auth'd HTTP calls
  against a test database), asserting external behavior: role enforcement (worker can't read
  others' entries or write to locked periods; admin can), entry validation (in < out, one entry
  per day, leave vs worked exclusivity), settings effects (changing anchor date moves lock
  boundaries), and export content for a seeded fortnight.
- **Secondary seam — unit tests on `packages/core`**: period math across anchor changes, DST
  transitions (NZ daylight saving), fortnight boundaries at midnight NZT, hours computation with
  and without break deduction, CSV shaping golden-file tests.
- **No implementation-detail tests** (no mocking Drizzle internals, no snapshotting React trees).
  UI verified by a thin e2e smoke pass (sign in → log entry → see it on admin dashboard → export)
  during /shakedown.
- Greenfield repo: no prior art; these tests establish the house style.

## Out of Scope (v1)

- Clock in/out punch, GPS/location tracking
- Approval workflow (submit/approve/reject)
- Overtime and penalty-rate calculation
- Job/site tagging, job costing
- Offline queue-and-sync (online-only; clear failure messaging)
- Direct Xero API integration (v2 goal — CSV import in v1)
- Multiple entries per day / split shifts / overnight shifts
- Multi-company/multi-tenant anything

## Risks & Rollout Notes

- **Xero CSV format risk**: the NZ timesheet import template must be verified against current
  Xero documentation during the export slice; format drift would break payroll upload. Mitigation:
  golden-file test pinned to the verified template + a manual import test with a real fortnight
  before first payroll use.
- **Auth is on the forbidden list**: full /omerta pass required; password handling entirely
  delegated to Better Auth, no custom crypto.
- **Timezone/DST**: NZ DST transitions land inside pay periods; period math unit tests cover them
  explicitly.
- **Store distribution**: internal distribution first (TestFlight / Play internal testing); public
  store listing is not required for v1 and can follow later. EAS builds from the monorepo.
- **Rollout**: seed admin account + settings, admin creates workers, one parallel fortnight run
  (app + existing process side by side), compare totals, then cut over.
- **Rollback**: pre-cutover, abandoning the app costs nothing (existing process still running).
  Data lives in Neon; exports keep historical fortnights recoverable as CSV at any time.
