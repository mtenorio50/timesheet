# 06 — admin-dashboard

Labels: enhancement, ready-for-agent

## Parent

famiglia/timesheet-app/contract.md

## What to build

The fortnight review surface on the web. Admin picks any pay period (current or past) and sees
every worker's fortnight: per-day entries (worked with times/hours/notes, leave with type), gaps
highlighted (weekdays with no entry), and per-worker totals split into worked hours and paid
leave hours. Admin can create, edit, and delete any entry for any worker in any period — the lock
rule does not bind admins, but every admin write records who made it (updated-by) for
accountability. Deactivated workers appear in past periods where they have entries.

Covers user stories 15, 16, 17, 19, 25, and 6's counterpart (admin fixes locked periods).

## Acceptance criteria

- [ ] Admin can navigate pay periods (previous/next and jump to current) and see all workers' days for the selected period.
- [ ] Days without an entry are visibly flagged per worker; workers with complete periods are distinguishable at a glance.
- [ ] Per-worker period totals show worked hours and paid-leave hours separately and match the shared core calculations.
- [ ] Admin can create, edit, and delete entries for any worker in any period, including locked ones (integration-tested), with the same validation rules as worker writes (times, one-entry-per-day, leave exclusivity).
- [ ] Every entry records which user last modified it; admin edits to another worker's entry show that attribution in the dashboard.
- [ ] Workers' clients cannot reach any all-workers endpoint (integration test).
- [ ] Deactivated workers with entries in the selected period are shown; those without any are not.

## Blocked by

04-leave-entries, 05-admin-roster-and-settings
