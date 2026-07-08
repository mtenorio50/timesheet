# Gate — timesheet-app

Latest slice appended on top.

## FINAL BRANCH GATE (all 8 slices)

- Date: 2026-07-09
- Commit: dc18a3e (branch job/timesheet-app)
- Verdict: GREEN

| Check | Result | Evidence |
|-------|--------|----------|
| Typecheck | PASS | web + mobile + core, 0 errors |
| Unit tests | PASS | core: 36 |
| Integration tests | PASS | web: 47 (8 suites) — 83 tests total across the repo |
| Build | PASS | Next.js production build compiles |
| Security (/omerta) | PASS | security/signoff.md — retrofit audit, OWASP 2021 + ASVS L2 spot; non-blocking limitations recorded |
| Secrets scan | PASS | branch history scanned; no secrets; .env untracked |
| Lint | N/A | no linter configured (greenfield; a tooling slice can add ESLint) |

Not yet done (pre-production, needs user): real Neon DATABASE_URL + migrate/seed; email provider for password reset; Xero hand-off decision; EAS build to verify mobile on-device (incl. push). See courier handoff + gate notes.

---

## Slice 08 — reminders

- Date: 2026-07-09
- Verdict: GREEN (server); mobile push delivery + deep-link need a dev-build/device to verify

| Check | Result | Evidence |
|-------|--------|----------|
| Typecheck | PASS | 3 workspaces |
| Unit tests | PASS | core: 36 (4 new — timeOfDayInTimeZone NZ, isReminderDue after-time/before-time/weekend) |
| Integration tests | PASS | web: 47 (4 new — reminds only active+token+no-entry, idempotent same-day, not before time, not weekends; stub sender + injected clock) |
| Build | PASS | routes /api/push/register, /api/cron/reminders |
| Live smoke | PASS | register 204; cron wrong-secret 401; cron correct-secret 200 (ran:false, before reminder time in real NZ) |
| Secrets scan | PASS | CRON_SECRET only in .env (gitignored) + .env.example placeholder |
| Scope check | PASS | core reminder timing; push_tokens table; reminders service (register/remove/run, idempotent); push-sender adapter; push + cron routes; mobile push registration + reminder deep-link |

**DEVICE-UNTESTED (needs EAS/dev build + physical device — not Expo Go):** actual Expo push delivery and the tap-to-open-today deep-link. Server decision/idempotency fully covered by injected-clock tests. Scheduler must POST /api/cron/reminders periodically on weekdays with the CRON_SECRET bearer.

---

## Slice 07 — pay-period CSV export (Xero hand-off)

- Date: 2026-07-09
- Verdict: GREEN (with an open product decision — see note)

| Check | Result | Evidence |
|-------|--------|----------|
| Xero format verification | DONE | developer.xero.com (Payroll NZ API timesheets: date/earningsRateID/numberOfUnits) + Xero App Store: **Xero Payroll NZ has NO native CSV timesheet import.** Routes are the Payroll NZ API or a bridge (UpSheets) that accepts flexible CSV. |
| Typecheck | PASS | 3 workspaces |
| Unit tests | PASS | core: 32 (4 new — earningsRateFor mapping, CSV golden, RFC-4180 escaping, empty) |
| Integration tests | PASS | web: 43 (3 new — admin-only 403, CSV attachment + header + row-per-entry, units total matches dashboard) |
| Build | PASS | route /api/admin/export |
| Live smoke | PASS | download returns text/csv attachment `timesheet_2026-06-29_2026-07-12.csv`, header + row, comma-note RFC-quoted, 8.5h correct |
| Secrets scan | PASS | clean |
| Scope check | PASS | core timesheet-csv; export builder; /api/admin/export; dashboard Download CSV link |

**OPEN DECISION (surfaced to user):** the contract assumed a "Xero NZ CSV import template" that doesn't exist. Built a generic per-day CSV (Employee, Email, Date, Earnings Rate, Units, Notes) that maps to both UpSheets and the Payroll NZ API. User must confirm the payroll hand-off route (UpSheets mapping vs API integration vs match a sample) and the earnings-rate names / unit basis (Hours vs Days) against their real Xero setup before first payroll use.

---

## Slice 06 — admin-dashboard

- Date: 2026-07-09
- Verdict: GREEN

| Check | Result | Evidence |
|-------|--------|----------|
| Typecheck | PASS | 3 workspaces clean |
| Integration tests | PASS | web: 40 total (6 new — overview 403 for non-admin, all-workers fortnight + worked totals + gaps, admin create in locked past period, admin-edit attribution, admin edit+delete any entry, paid-leave counted separately) |
| Build | PASS | route /api/admin/entries; page /dashboard/overview |
| Live smoke | PASS | admin creates entry for a worker (201); overview marks editedByAdmin:true |
| Secrets scan | PASS | clean |
| Scope check | PASS | admin-entries overview service; adminCreateEntryForUser; /api/admin/entries GET+POST; /dashboard/overview page with per-day inline editor; admin-client additions |

Notes:
- Overview computes worked vs leave totals, missing weekdays (≤ today), and per-day admin attribution in one query over the period's date range.
- Admin edit/delete reuse /api/entries/[id] (admin bypasses lock + ownership); create-for-worker is the one new admin path.
- Deactivated workers appear only where they have entries in the period.

---

## Slice 05 — admin-roster-and-settings

- Date: 2026-07-09
- Verdict: GREEN

| Check | Result | Evidence |
|-------|--------|----------|
| Typecheck | PASS | 3 workspaces clean |
| Unit tests | PASS | core: 28 (unchanged) |
| Integration tests | PASS | web: 34 total (8 new — admin creates worker who signs in, roster 403 for non-admin, deactivate blocks sign-in, settings PUT admin-only + 400 on invalid, anchor change moves lock boundary, break deduction math, bad-break 400) |
| Build | PASS | routes /api/admin/users, /api/admin/users/[id], /api/settings; pages /dashboard/{users,settings} |
| Live smoke | PASS | create worker 201 → signs in; deactivate 200 → sign-in 403; settings PUT 200 (break on, 7.5h); worker roster 403 |
| Secrets scan | PASS | clean |
| Scope check | PASS | requireAdmin; users + settings services; admin API routes; admin web pages; mobile settings fetch + conditional break field; standard_day_hours → doublePrecision |

Notes:
- Deactivate = Better Auth ban (blocks sign-in) via direct column write; historical entries preserved.
- standard_day_hours changed integer→doublePrecision to allow 7.5h days (migration 0002).
- GET /api/settings readable by any authed user (mobile needs break/hours config); PUT admin-only.

---

## Slice 04 — leave-entries

- Date: 2026-07-09
- Verdict: GREEN

| Check | Result | Evidence |
|-------|--------|----------|
| Typecheck | PASS | 3 workspaces clean |
| Unit tests | PASS | core: 28 (4 new — leaveDayHours paid=standard/unpaid=0/worked throws, isLeaveKind) |
| Integration tests | PASS | web: 26 total (8 new — paid/unpaid leave hours, reject leave-with-times, reject worked-with-leave-kind, worked→leave replace = one entry, 409 dup, total counts leave, lock applies to leave) |
| Build | PASS | compiles |
| Live smoke | PASS | annual_leave 201 (8h, null times), leave+times 400, leave→worked PATCH 200 (one entry, 9h) |
| Secrets scan | PASS | clean |
| Scope check | PASS | core leave helpers; entries service unified worked/leave (input union, toEntryColumns, toTimeEntry leave hours); mobile DayEntry worked/leave toggle |

Notes:
- One row per day, one kind; switching worked↔leave is an explicit edit (PATCH), not a second row.
- createWorkedEntry→createEntry, updateOwnWorkedEntry→updateEntry, parseWorkedEntryInput→parseEntryInput.

---

## Slice 03 — pay-periods-and-lock

- Date: 2026-07-09
- Verdict: GREEN

| Check | Result | Evidence |
|-------|--------|----------|
| Typecheck | PASS | 3 workspaces clean |
| Lint | N/A | No linter yet |
| Unit tests | PASS | core: 24 tests (period math: index/boundaries/negative, NZ current-period rollover, 14-day listing, in-period, worker lock incl. future-period) |
| Integration tests | PASS | web: 18 total; 6 new — backdate within current period (201), locked past-period write (403), anchor-move unlocks, delete own current entry (204), 14-day view + total + lock flags, past period all-locked |
| Build | PASS | routes unchanged; compiles |
| Live smoke | PASS | Worker: locked date 403 (useful msg), backdate-in-period 201, past-period view 14/14 locked. Admin: bypasses lock (201) — confirms slice-06 admin path early |
| Secrets scan | PASS | clean |
| Scope check | PASS | core periods + calendar day-math; entries service lock/delete/period-view; entry routes GET/DELETE; mobile Fortnight+DayEntry screens |

Notes:
- Lock rule lives at the API (assertCanWrite): workers bound to current period, admins unrestricted.
- Period-view types moved to core so web + mobile share one shape.
- TodayEntryScreen replaced by FortnightScreen + DayEntryScreen.

---

## Slice 02 — worker-daily-entry

- Date: 2026-07-09
- Verdict: GREEN

| Check | Result | Evidence |
|-------|--------|----------|
| Typecheck | PASS | `npm run typecheck` — web, mobile, core clean |
| Lint | N/A | No linter configured yet (deferred to a tooling slice) |
| Unit tests | PASS | core: 13 tests (hours computation incl. break/precision/invalid-range; NZ calendar-date incl. DST) |
| Integration tests | PASS | web: 12 tests total; 8 new for entries — create/read/update own, reject in≥out, duplicate day (409), client-supplied hours (400), unauth (401), worker isolation read+write (404) |
| Build | PASS | `npm run build` — routes /api/entries, /api/entries/[id], /api/entries/today registered |
| Live smoke | PASS | Against running server: today=null → create 201 (hours 9, date 2026-07-09 NZ) → dup 409 → bad range 400 (useful msg) → client hours 400 → update 200 (hours 8.5) |
| Secrets scan | PASS | .env/.data/node_modules gitignored+unstaged; staged diff clean |
| Scope check | PASS | Only slice-02 files: core hours/calendar/entry, entries table+migration, entries service+routes, mobile entry screen |

Notes:
- Hours are computed on read, never stored (no hours column) — structurally enforces the "derived" rule.
- Break deduction respected from settings (default off); break field surfaces in slice 05.
- Backdating/lock, delete, and fortnight view are slice 03; leave kinds slice 04.

---

## Slice 01 — walking-skeleton

- Date: 2026-07-08
- Commit: 3ef975c
- Verdict: GREEN

| Check | Result | Evidence |
|-------|--------|----------|
| Typecheck | PASS | web, mobile, core — 0 errors |
| Lint | N/A | No linter yet |
| Tests | PASS | 4 integration (sign-in success/failure, /api/me auth, no sign-up) |
| Build | PASS | Next.js production build |
| Live smoke | PASS | unauth 401, admin sign-in→token, /api/me 200, sign-up 400 |
| Secrets scan | PASS | .env/.data gitignored; staged diff clean |
| Scope check | PASS | slice-01 scaffolding only |
