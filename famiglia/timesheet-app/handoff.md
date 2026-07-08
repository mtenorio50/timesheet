# Handoff — timesheet-app

- Date: 2026-07-09
- Branch: `job/timesheet-app` (off `main`), HEAD `dc18a3e`
- Status: all 8 planned slices implemented; final gate GREEN; security sign-off PASS.
  Not yet merged, not yet deployed.

## What this is

Royal Glass (NZ) internal timesheet. Workers log daily time in/out (or leave) from an Expo
mobile app; admins review every worker's fortnight, correct anything, manage the roster and
company settings, and download a pay-period CSV — all from a Next.js web dashboard. One Neon
Postgres database behind a single Next.js API serving both clients.

## What changed (commits, oldest first)

- `ba94ff4` plan (sit-down, contract, 8 slice briefs)
- `3ef975c` 01 walking skeleton — monorepo, Better Auth, `/api/me`
- `3abb9cb` 02 worker daily entry — entries table, derived hours
- `a4fda2b` 03 pay periods & lock — fortnight math, current-period lock, delete
- `66431a5` 04 leave entries — annual/sick/public-holiday/unpaid
- `fd8b83d` 05 admin roster & settings — create/deactivate users, company settings
- `78bec06` 06 admin dashboard — all-workers fortnight, totals, gaps, edit-anyone
- `e626b18` 07 pay-period CSV export
- `dc18a3e` 08 reminders — push tokens, scheduled job (server-side)

## Current state

- **83 tests** (36 core unit + 47 web integration), typecheck (3 workspaces), and the Next.js
  production build all pass on `dc18a3e`. Every slice also passed a live HTTP smoke test.
- **Security**: `famiglia/timesheet-app/security/signoff.md` — PASS (retrofit audit; OWASP
  2021 + ASVS L2 spot-check). Per-route + per-resource authZ verified; no secrets committed;
  all DB access parameterized (Drizzle).
- Layout: `apps/web` (Next.js UI + API), `apps/mobile` (Expo), `packages/core` (pure domain +
  types). Domain glossary in `CONTEXT.md`. Local dev/tests run on embedded PGlite when
  `DATABASE_URL` is unset.

## What remains before production (needs the user)

1. **Wire real Neon** — put `DATABASE_URL` in `apps/web/.env`, then `npm run db:migrate` and
   `npm run seed` (needs `SEED_ADMIN_*`). Set strong `BETTER_AUTH_SECRET` and `CRON_SECRET`.
2. **Xero hand-off decision (open)** — Xero Payroll NZ has *no native CSV timesheet import*
   (verified). The export is a generic per-day CSV that maps onto UpSheets or the Payroll NZ
   API. Confirm the route (UpSheets vs API integration vs match a sample) and the earnings-rate
   names / unit basis (Hours vs Days) against the real Xero setup. See slice-07 note in gate.md.
3. **Email provider** — password reset only logs the URL in dev; wire a provider in
   `apps/web/src/lib/mailer.ts` before relying on reset in production.
4. **Mobile on a device** — never run on a device (typecheck + shared-HTTP only). Build with EAS
   and verify sign-in, logging, and especially **push reminders + deep-link** (needs a dev/EAS
   build; not Expo Go).
5. **Reminder scheduler** — configure something to `POST /api/cron/reminders` periodically on
   weekdays with the `CRON_SECRET` bearer (e.g. Vercel Cron or system cron).
6. **Confirm defaults with payroll** — fortnight anchor date, standard day hours (default 8),
   reminder time (default 17:00). All editable in the admin settings page.

## Suggested next steps

- Merge `job/timesheet-app` → `main` (open a PR) once you've eyeballed the foundation.
- Then `/getaway` for the release checklist (migrations, deploy, rollback, monitoring) when you
  wire Neon and pick hosting.
- A small follow-up slice could add ESLint/Prettier (no linter configured yet) and the email
  provider adapter.

## Risks / watch-items

- Xero format is the one genuinely external unknown — validate with a real import before first
  payroll run.
- NZ DST is handled in `packages/core` (calendar-date math is UTC-midnight based; only "today"
  is timezone-sensitive) and unit-tested, but worth a sanity check across the Apr/Sep DST
  switch in staging.
