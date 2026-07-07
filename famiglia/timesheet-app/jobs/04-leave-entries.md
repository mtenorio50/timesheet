# 04 — leave-entries

Labels: enhancement, ready-for-agent

## Parent

famiglia/timesheet-app/contract.md

## What to build

A day can be a leave day instead of a worked day. Entry kinds expand to: worked, annual_leave,
sick, public_holiday, unpaid. A leave entry has no time in/out; a paid leave day counts as the
standard-day-hours setting (default 8) toward totals; unpaid counts as zero. A day holds either a
worked entry or a leave entry, never both — replacing one kind with the other is an explicit
worker action within the current period (lock rules from slice 03 apply identically to leave).
The mobile fortnight view lets a worker mark a day as leave (choosing the type), shows leave days
distinctly, and includes paid leave in the period total.

Covers user stories 7 and the settings premise of 22 (standard day hours).

## Acceptance criteria

- [ ] Worker can mark any current-period day as annual leave, sick, public holiday, or unpaid from the mobile app, and change or remove it within the current period.
- [ ] A leave entry stores no times; the API rejects leave entries carrying time in/out and worked entries carrying a leave type.
- [ ] Creating a leave entry on a day with a worked entry (or vice versa) is rejected unless it is an explicit replace action; after replacing, exactly one entry exists for that day.
- [ ] Period totals count paid leave days as standard-day-hours from settings and unpaid as zero, proven by unit tests (including a changed standard-day-hours value).
- [ ] Lock rule applies: no leave changes in locked periods for workers (integration test).
- [ ] Fortnight view visually distinguishes worked, each leave type, and missing days.

## Blocked by

03-pay-periods-and-lock
