# 07 — xero-export

Labels: enhancement, ready-for-agent

## Parent

famiglia/timesheet-app/contract.md

## What to build

The payroll payoff: from the admin dashboard, download a CSV for the selected pay period shaped
for Xero Payroll NZ timesheet import. First task inside this slice is verification: check current
Xero NZ documentation for the exact timesheet import template (columns, date formats, earnings
rate identifiers, how leave is or isn't accepted via timesheet import) and record the verified
format as a short note alongside the golden-file test. Worked days export with their hours; paid
leave days export as standard-day-hours against the appropriate leave label if the template
supports it, otherwise leave is summarized separately (e.g. a second sheet/file or an on-screen
summary) — resolve this against the real docs, do not guess. Generation is server-side from the
same core calculations the dashboard uses; the file is deterministic for a given dataset.

Covers user story 18 and the export half of 25.

## Acceptance criteria

- [ ] The current Xero Payroll NZ timesheet import format has been verified against live Xero documentation and recorded in the repo next to the export tests, including the decision on how leave is handled.
- [ ] Admin can download the export for any pay period from the dashboard.
- [ ] The CSV matches the verified template exactly for a seeded fortnight (golden-file test): correct columns, date formats, per-day hours, per-worker rows.
- [ ] Exported totals equal the dashboard totals for the same period (shared calculation, integration-tested).
- [ ] Deactivated workers' entries in the period are included.
- [ ] Break deduction (when enabled) is reflected in exported hours.
- [ ] Export routes are admin-only (integration test).

## Blocked by

06-admin-dashboard
