# Job: timesheet-app

- Mode: full
- Entry: idea
- Opened: 2026-07-07T00:00:00
- Status: in-progress

## Notes

- Greenfield: empty directory, no git repo, no famiglia/profile.json yet.
- Plan: run /sit-down for requirements, then /consigliere + git init before code stages.

## Pipeline

| Stage | Skill | Status | Artifact |
|-------|-------|--------|----------|
| Requirements | /sit-down | done | famiglia/timesheet-app/sit-down.md + CONTEXT.md |
| PRD | /contract | done | famiglia/timesheet-app/contract.md |
| Slices | /capo | done | famiglia/timesheet-app/jobs/01..08 (approved by user) |
| Isolate | /cleaner (isolate) | done | branch job/timesheet-app off main (fresh repo, single sequential job — branch fallback, no worktree needed) |
| Implement | /soldato | done (slices 01-07) | 01-06 (…78bec06), 07 pay-period CSV export done. FINDING: Xero NZ has NO native CSV timesheet import — built generic per-day CSV (maps to UpSheets/API); earnings-rate names + unit basis + hand-off route await user confirmation. Next 08 reminders. |
| Tests | /shakedown | pending | test report |
| Security | /omerta | pending | famiglia/timesheet-app/security/ |
| Architecture | /commission | pending | review notes |
| Code review | /enforcer | pending | review notes |
| Gate | /cleaner (gate) | pending | gate report |
| Release | /getaway | pending | release checklist |
| Handoff | /courier | pending | famiglia/timesheet-app/handoff.md |
