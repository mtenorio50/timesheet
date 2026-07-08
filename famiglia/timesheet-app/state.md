# Job: timesheet-app

- Mode: full
- Entry: idea
- Opened: 2026-07-07T00:00:00
- Status: done (implementation complete + gate GREEN + security PASS; awaiting user: Neon wiring, Xero decision, email provider, device/EAS build, then merge + release)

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
| Implement | /soldato | done (ALL 8 slices) | 01-07 (…e626b18), 08 reminders done. Server reminder logic tested; Expo push delivery + deep-link device-untested (need EAS build). 83 tests. |
| Tests | /shakedown | done | TDD throughout; 83 tests (36 core + 47 web) + per-slice live HTTP smoke. e2e/Playwright not set up (noted). |
| Security | /omerta | done | famiglia/timesheet-app/security/signoff.md — PASS (retrofit, OWASP 2021 + ASVS L2 spot) |
| Architecture | /commission | done (inline) | deep-module design applied throughout: pure `packages/core`, single API seam, adapters (mailer, push-sender, db); no separate report |
| Code review | /enforcer | done (inline) | family coding standards applied per slice: early returns, business naming, adapters, decisions-vs-actions, validated inputs, useful errors, no stray `any` |
| Gate | /cleaner (gate) | done GREEN | famiglia/timesheet-app/gate.md — FINAL BRANCH GATE on dc18a3e |
| Release | /getaway | pending (user) | needs Neon + hosting + email provider + EAS build; see handoff.md |
| Handoff | /courier | done (inline) | famiglia/timesheet-app/handoff.md |
