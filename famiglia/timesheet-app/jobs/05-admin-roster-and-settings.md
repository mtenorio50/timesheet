# 05 — admin-roster-and-settings

Labels: enhancement, ready-for-agent

## Parent

famiglia/timesheet-app/contract.md

## What to build

The admin's web dashboard gains roster and settings management. Roster: admin creates worker
accounts (name, email, role worker/admin) which triggers the credential setup flow (invite or
initial password via the auth library's supported mechanism), and deactivates people who leave —
deactivated users cannot sign in, but their historical entries remain intact and visible. No
self-signup remains the rule. Settings: a company settings page edits the pay-period anchor date,
standard day hours, reminder time, and the break-deduction toggle. Enabling break deduction makes
a break-minutes field appear on worked-entry forms (mobile) and changes hours to
(out − in) − break; disabling hides the field and reverts the calculation without corrupting
existing data. All roster and settings routes are admin-only, enforced at the API.

Covers user stories 20, 21, 22, 23, 25 (preservation half), 24 (admin logs own time like anyone —
verify, no special build).

## Acceptance criteria

- [ ] Admin can create a worker account from the web dashboard; the new worker can complete sign-in on mobile.
- [ ] Admin can deactivate a user; that user can no longer sign in; their historical entries remain readable to admin.
- [ ] Admin can edit anchor date, standard day hours, reminder time, and break-deduction toggle from a settings page; changes take effect without redeploy.
- [ ] Changing the anchor date immediately changes which periods are locked (integration test via API).
- [ ] With break deduction enabled: mobile worked-entry form shows break minutes; computed hours = (out − in) − break; API validates break ≥ 0 and break < (out − in). With it disabled the field is absent and hours = out − in.
- [ ] Non-admin requests to roster and settings routes are rejected (integration tests).
- [ ] An admin account can create/edit its own time entries exactly like a worker (smoke-verified).

## Blocked by

03-pay-periods-and-lock
