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
| Implement | /soldato | done (slices 01-04) | 01 (3ef975c), 02 (3abb9cb), 03 (a4fda2b), 04 leave-entries done; next 05 admin-roster-and-settings |
| Tests | /shakedown | pending | test report |
| Security | /omerta | pending | famiglia/timesheet-app/security/ |
| Architecture | /commission | pending | review notes |
| Code review | /enforcer | pending | review notes |
| Gate | /cleaner (gate) | pending | gate report |
| Release | /getaway | pending | release checklist |
| Handoff | /courier | pending | famiglia/timesheet-app/handoff.md |
