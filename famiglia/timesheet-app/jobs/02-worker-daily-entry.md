# 02 — worker-daily-entry

Labels: enhancement, ready-for-agent

## Parent

famiglia/timesheet-app/contract.md

## What to build

A worker logs today's time from the mobile app. The entries model comes to life: one row per user
per day with kind `worked`, time in, time out, optional notes; the date is set by the server to
today in Pacific/Auckland and is not client-supplied for creation. The mobile home screen lets
the worker enter time in and time out (sensible pickers), see the computed hours update live, add
a note, and save. Saving requires a connection; a failed save shows a clear retry message and
never pretends to have saved. The worker can view and edit today's entry after saving. Hours are
always derived (out − in), never stored or accepted as input.

Validation is enforced at the API: time in must be before time out, both on the same day; only
one entry per user per day; workers can only touch their own entries. Hours computation lives in
the shared core package as a pure function.

Covers user stories 1, 2, 3, 4, 13, 14 (for today's scope).

## Acceptance criteria

- [ ] A signed-in worker can create today's entry (time in, time out, optional notes) from the mobile app and see it persisted after app restart.
- [ ] Computed hours display live while editing times, and match out − in exactly.
- [ ] The API rejects: time in ≥ time out; a second entry for the same day; a client-supplied hours value; another user's entry being read or written.
- [ ] Entry creation dates the entry "today" in Pacific/Auckland on the server, regardless of device timezone.
- [ ] A save attempted with no connectivity shows a clear error and the entry is not silently lost from the form.
- [ ] Hours computation is a pure function in the shared package with unit tests (normal day, minute precision, invalid ranges).
- [ ] API integration tests cover create/read/update of own entry, all rejection cases above, and worker-isolation (user A cannot see user B's entries).

## Blocked by

01-walking-skeleton
