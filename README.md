# Royal Glass Timesheet

Internal timesheet for Royal Glass (NZ). Workers log daily time in/out from an
Android/iOS app; admin reviews, corrects, and exports a fortnightly
Xero-ready CSV from a web dashboard.

Domain vocabulary lives in [CONTEXT.md](CONTEXT.md). Planning artifacts and
job state live under [famiglia/timesheet-app/](famiglia/timesheet-app/).

## Layout

| Path | What |
|------|------|
| `apps/web` | Next.js — admin dashboard **and** the API for both clients |
| `apps/mobile` | Expo (React Native) — workers' app |
| `packages/core` | Shared domain types and pure business logic |

Database: Neon Postgres (Drizzle ORM). With no `DATABASE_URL` set, an embedded
PGlite database is used instead — zero-credential local dev; tests always use
an in-memory one.

## Setup

```bash
npm install
cp apps/web/.env.example apps/web/.env   # fill in values
npm run db:generate                      # regenerate migrations after schema changes
npm run db:migrate                       # apply migrations (Neon only; embedded db migrates itself)
npm run seed                             # create settings + first admin (SEED_ADMIN_* vars)
```

## Run

```bash
npm run dev:web      # web on http://localhost:3000
npm run dev:mobile   # Expo dev server (press a for Android, i for iOS)
```

The mobile app talks to the web app's API; set `EXPO_PUBLIC_API_URL` in
`apps/mobile/.env` to the web app URL reachable from the device (defaults to
`http://localhost:3000`, which works for iOS simulator; Android emulator needs
`http://10.0.2.2:3000`).

## Test / verify

```bash
npm run test         # all workspaces (integration tests run on in-memory Postgres)
npm run typecheck    # all workspaces
npm run build        # production build of the web app
```
