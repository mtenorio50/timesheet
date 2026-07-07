# Sit-Down Record: timesheet-app

Date: 2026-07-07 · Entry: idea · Mode: full

## The job in one line

Internal timesheet app for Royal Glass (NZ): workers log daily time in/out on their phones;
admin reviews, corrects, and exports a fortnightly Xero-ready CSV for payroll.

## Decisions (in interview order)

1. **Users**: Royal Glass employees only (closed roster, under 15 people). Two roles: **worker** and **admin**.
2. **Time capture (v1)**: manual entry — no clock-punch. Date auto-set to today; worker enters **time in**, **time out**, optional **notes**. App computes hours = out − in.
3. **Backdating rule**: workers can create/edit entries anywhere in the **current pay period**; older periods are **locked** for workers — only admin can edit them.
4. **Admin capabilities (v1)**: view all workers' timesheets, edit any entry (any period), export per pay period. No approve/reject workflow in v1.
5. **Auth**: email/password, accounts created by admin (no self-signup). Password reset via email.
6. **Stack**: monorepo — `apps/mobile` (Expo/React Native, TypeScript) for workers; `apps/web` (Next.js + TypeScript) for the admin dashboard **and** the API routes serving both apps; **Neon Postgres** via Drizzle ORM; **Better Auth** for sessions. Matches the user's existing rgtools tooling (user explicitly chose Neon over Supabase).
7. **Admin surface**: full admin dashboard on web (Next.js); mobile app is primarily for workers. (Admin can still log their own time in the mobile app like any worker.)
8. **Pay period**: **fortnightly**, anchor start date is a **configurable admin setting** (not hard-coded). All date logic in **Pacific/Auckland**.
9. **Breaks**: not deducted today (pay ignores breaks). Hours = out − in. Break deduction is a **company setting, default off** (optional break-minutes field appears when enabled).
10. **Export**: CSV shaped to **Xero Payroll NZ** timesheet import for a selected fortnight. Direct Xero API push is v2. Exact Xero NZ template to be verified during implementation.
11. **Offline**: online-only v1. Clear failure message on no connection; fortnight-long edit window covers dead zones.
12. **Pulled into v1 during non-goals review**:
    - **Reminder notifications** — push reminder (Expo notifications) if no entry logged today; time configurable, skip if entry/leave exists.
    - **Leave/holiday entries** — a day can be marked annual leave / sick / public holiday / unpaid instead of hours. Leave day = "standard day hours" company setting (default 8h) — *flag: confirm value with admin*.

## Non-goals (v1)

- Clock in/out punch, GPS/location tracking
- Approval workflow (submit/approve/reject)
- Overtime / penalty-rate calculation
- Job/site tagging or job costing
- Offline queue-and-sync
- Direct Xero API integration (v2)
- Multiple entries per day / split shifts (one entry per day + leave flag)
- Overnight shifts (time out must be after time in, same day; admin handles rare cases manually)

## Open items carried to implementation

- Verify exact Xero Payroll NZ timesheet CSV import template.
- Confirm "standard day hours" default (8h) and reminder time default with admin.
