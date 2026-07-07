# 03 — pay-periods-and-lock

Labels: enhancement, ready-for-agent

## Parent

famiglia/timesheet-app/contract.md

## What to build

Fortnightly pay periods and the lock rule, end to end. Pure functions in the shared core package
derive period boundaries from the settings anchor date: which period a date falls in, the current
period (today in Pacific/Auckland), and whether a date is locked (any period before the current
one). The mobile app grows a fortnight view: the worker sees all 14 days of the current period,
which days have entries, running total hours, and can add or edit an entry on any day in the
current period (not just today — this extends slice 02's create-today-only rule to
create/edit-within-current-period, with the server still assigning/validating dates). Past
periods are viewable but visibly locked. The API enforces the lock: workers cannot create, edit,
or delete entries dated in a locked period; deletes of own current-period entries are allowed.

Covers user stories 5, 6, 8, and the settings premise of 21.

## Acceptance criteria

- [ ] Period math is pure, unit-tested, and driven by the anchor date from settings: period containing a date, current period, locked/unlocked — including tests across NZ daylight-saving transitions and at period boundaries (23:59/00:00 NZ time).
- [ ] Worker's mobile fortnight view shows all days of the current period with per-day status (entry logged / missing) and total hours for the period.
- [ ] Worker can create and edit entries for any day in the current period, including past days within it; the server validates the date is inside the current period.
- [ ] Worker can delete their own current-period entry.
- [ ] Worker can view previous fortnights read-only; locked days are visually distinct and editing is not offered.
- [ ] API rejects worker create/edit/delete for any date in a locked period (verified by integration tests using a manipulated anchor date/test clock).
- [ ] Changing the anchor date in settings (via direct data change for now — admin UI arrives in slice 05) moves the lock boundary accordingly, proven by an integration test.

## Blocked by

02-worker-daily-entry
