# CONTEXT.md — Domain Glossary (Royal Glass Timesheet)

Canonical terms. Code, issues, and docs use these words with exactly these meanings.

- **Worker** — a Royal Glass employee who logs their own time. Cannot see others' entries.
- **Admin** — a user who can view/edit all entries in any period, manage settings, and export. Admins may also log their own time like a worker.
- **Time Entry** — one row per worker per day: date, time in, time out, optional notes. Hours are computed (out − in), never stored as user input.
- **Leave Entry** — a day marked as leave instead of worked time. Types: annual leave, sick, public holiday, unpaid. Counts as *Standard Day Hours* (except unpaid = 0). A day holds either a Time Entry or a Leave Entry, never both.
- **Pay Period** — a fortnight (14 days) starting from the *Anchor Date*. All exports and lock rules operate on pay periods, never calendar weeks/months.
- **Anchor Date** — admin-configurable date the fortnight cycle counts from. Changing it re-derives all period boundaries.
- **Current Period** — the pay period containing today in **Pacific/Auckland** time. All "today"/period math uses this timezone.
- **Locked Period** — any pay period before the current one. Workers cannot create or edit entries in a locked period; admins can.
- **Standard Day Hours** — company setting (default 8) for how many hours a paid leave day represents.
- **Break Deduction** — company setting, default off. When on, entries gain a break-minutes field and hours = (out − in) − break.
- **Xero Export** — a CSV for one pay period shaped to the Xero Payroll NZ timesheet import template. The only v1 output to payroll.
- **Reminder** — push notification sent to a worker at a configurable time if today has no Time Entry or Leave Entry.
