# 01 — walking-skeleton

Labels: enhancement, ready-for-agent

## Parent

famiglia/timesheet-app/contract.md

## What to build

The end-to-end tracer bullet: a monorepo containing a Next.js (TypeScript) web app that serves
both the admin UI shell and all API routes, an Expo (React Native, TypeScript) mobile app, a
shared core package for domain types/logic, and a Neon Postgres database accessed via Drizzle
ORM. Authentication with Better Auth: email/password, no self-signup, sessions that work from the
web app (cookies) and the mobile app (bearer token). A seed script creates the first admin
account and the singleton company settings row (anchor date, standard day hours 8, break
deduction off, reminder time 17:00). Signing in on web and on mobile and seeing your own name and
role from an authenticated "current user" endpoint proves every layer is connected.

Covers user stories 11, 12 (auth), and establishes story 24's premise (admin is a normal user
with an elevated role).

## Acceptance criteria

- [ ] Monorepo installs and builds with one command from the root; web and mobile apps start locally.
- [ ] Database schema is managed by migrations (users + settings tables exist; settings is a seeded singleton).
- [ ] Seed script creates an admin user (credentials via environment/config, never hard-coded) and default settings.
- [ ] Admin can sign in on the web app; a signed-in page shows their name and role from the API.
- [ ] The same account signs in on the Expo app (dev build/simulator) and the app shows name and role from the same endpoint.
- [ ] Password reset by email works (or is verifiably wired to the auth library's reset flow with the email provider stubbed in dev).
- [ ] Unauthenticated requests to any API route other than auth endpoints are rejected.
- [ ] There is no self-signup path exposed on either client or the API.
- [ ] An API integration test suite runs against a test database and covers: sign-in success/failure and the current-user endpoint.
- [ ] README documents local setup (env vars, database, running both apps, running tests).

## Blocked by

None - can start immediately.
