# Security sign-off — timesheet-app

- Stack: node (Next.js App Router + Drizzle/Neon; Expo client)
- Mode: retrofit (audited the built branch)
- Date: 2026-07-09
- Reviewed-commit: dc18a3e (branch job/timesheet-app)
- Standards: OWASP Top 10:2021, OWASP ASVS 4.0 Level 2 (spot-assessed)
- Verdict: **PASS** (with documented non-blocking limitations)

## Checklist

| Check | Result | Notes |
|-------|--------|-------|
| Authentication | PASS | Better Auth email/password; `disableSignUp: true` (closed roster, verified — sign-up endpoint returns 400 live). Secret from `BETTER_AUTH_SECRET` env, never hard-coded. Cookie (web) + bearer (mobile) sessions. Password reset delegated to Better Auth. |
| Authorization (per-resource) | PASS | Every non-auth API route calls `requireUser`/`requireAdmin` (verified by grep over `app/api`). Worker ↔ worker isolation enforced in `loadEntryVisibleTo` (others' entries → 404) and `getPayPeriodView` (filtered by user id). Admin-only routes (users, settings PUT, admin entries, export) reject non-admins (403, tested). Lock rule enforced server-side in `assertCanWrite`, not the client. |
| Input validation | PASS | Zod `.strict()` on all writes (entries worked/leave union, settings, user create, push token, cron). Strict rejects mass-assignment (client-supplied `hours`, stray `role`, unknown keys) — tested. Hours always derived server-side, never accepted. |
| Injection (SQLi) | PASS | All DB access via Drizzle query builder (parameterized). No raw/interpolated SQL (verified by grep). |
| Output / data exposure | PASS | `/api/me` and admin views return only intended fields. Workers cannot read other workers' data. No stack traces leaked — `handleRoute` maps errors to `{error}` messages. |
| Logging & auditing | PASS | No secrets/PII written to logs in production paths. Entry writes record `updatedBy` (audit trail; admin edits flagged). Dev-only mailer logs the reset URL under `NODE_ENV !== production` only. |
| Secrets handling | PASS | No secrets committed (branch history scanned). `.env` gitignored and untracked; only `.env.example` placeholders present. `CRON_SECRET` required — `/api/cron/reminders` fails closed (500 if unset, 401 on mismatch). |
| Deactivation | PASS | Deactivate = Better Auth ban: sign-in blocked (403, verified live) and active sessions rejected at `requireUser`. History preserved. |
| Role escalation | PASS | No self-service role change; role is set only via admin-only `createUserAccount`. Better Auth admin plugin endpoints (`/api/auth/admin/*`) enforce `adminRoles: ["admin"]`. |
| OWASP Top 10:2021 | PASS | A01 broken access control — covered (per-route + per-resource authZ). A03 injection — parameterized. A02/crypto — passwords hashed by Better Auth (scrypt). A05 misconfig — sign-up disabled, fail-closed cron. A07 auth failures — library-managed. Others N/A for scope. |
| ASVS L2 (spot) | PASS | V2 (auth), V4 (access control), V5 (validation), V7 (error/log) spot-checked; no failures. |

## Non-blocking limitations (operational, not code security defects)

1. **Password reset not deliverable in production yet** — `sendEmail` throws until a real email
   provider adapter is wired (dev logs the URL). Story 12 is functionally incomplete in prod
   until then. Track before go-live.
2. **`BETTER_AUTH_SECRET` / `CRON_SECRET` must be set to strong values in production** — dev uses
   weak placeholders in the (gitignored) `.env`. `.env.example` documents them.
3. **Rate limiting** — relies on Better Auth's built-in limiter (enabled by default in
   production). Confirm it's active against the real deployment.
4. **Mobile push delivery + deep-link device-untested** — no security impact; functional gap
   noted in gate.md (needs an EAS build).

## Verdict

**PASS.** All applicable code-level security checks pass on commit dc18a3e. The limitations above
are configuration/operational items for the release step (`/getaway`), not defects in the
committed code. Re-run this sign-off if auth, roles, or the export/settings surfaces change.
