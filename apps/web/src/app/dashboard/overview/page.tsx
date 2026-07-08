"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { AdminOverview, AdminWorkerPeriod, AdminDay } from "../../../lib/admin-entries";
import {
  fetchOverview,
  adminCreateEntry,
  adminUpdateEntry,
  adminDeleteEntry,
} from "../../../lib/admin-client";

export default function OverviewPage() {
  const [periodParam, setPeriodParam] = useState("current");
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (period: string) => {
    setError(null);
    try {
      setOverview(await fetchOverview(period));
    } catch (loadError) {
      setError((loadError as Error).message);
    }
  }, []);

  useEffect(() => {
    load(periodParam);
  }, [periodParam, load]);

  if (error && !overview) {
    return <main style={{ padding: 24, color: "#b3261e" }}>{error}</main>;
  }
  if (!overview) return <main style={{ padding: 24 }}>Loading…</main>;

  return (
    <main style={{ maxWidth: 900, margin: "4vh auto", padding: 24 }}>
      <Link href="/dashboard">‹ Dashboard</Link>
      <h1 style={{ fontSize: 22 }}>Fortnight overview</h1>

      <div style={{ display: "flex", gap: 12, alignItems: "center", margin: "12px 0" }}>
        <button onClick={() => setPeriodParam(String(overview.period.index - 1))}>
          ‹ Prev
        </button>
        <span style={{ color: "#5f6368" }}>
          {overview.period.start} → {overview.period.end}
          {overview.isCurrent ? " (current)" : ""}
        </span>
        <button onClick={() => setPeriodParam(String(overview.period.index + 1))}>
          Next ›
        </button>
        <button onClick={() => setPeriodParam("current")}>Today</button>
        <a
          href={`/api/admin/export?period=${overview.period.index}`}
          style={{ marginLeft: "auto" }}
        >
          Download CSV
        </a>
      </div>

      {error && <p style={{ color: "#b3261e" }}>{error}</p>}

      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ textAlign: "left", borderBottom: "1px solid #ccc" }}>
            <th>Worker</th>
            <th>Worked</th>
            <th>Leave</th>
            <th>Gaps</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {overview.workers.map((worker) => (
            <WorkerRows
              key={worker.userId}
              worker={worker}
              expanded={expanded === worker.userId}
              onToggle={() =>
                setExpanded(expanded === worker.userId ? null : worker.userId)
              }
              onChanged={() => load(periodParam)}
            />
          ))}
        </tbody>
      </table>
    </main>
  );
}

function WorkerRows({
  worker,
  expanded,
  onToggle,
  onChanged,
}: {
  worker: AdminWorkerPeriod;
  expanded: boolean;
  onToggle: () => void;
  onChanged: () => void;
}) {
  return (
    <>
      <tr style={{ borderBottom: "1px solid #eee" }}>
        <td>
          {worker.name}
          {!worker.active && <span style={{ color: "#b3261e" }}> (inactive)</span>}
        </td>
        <td>{worker.workedHours} h</td>
        <td>{worker.leaveHours} h</td>
        <td style={{ color: worker.missingWeekdays > 0 ? "#b3261e" : "#1e8e3e" }}>
          {worker.missingWeekdays}
        </td>
        <td>
          <button onClick={onToggle}>{expanded ? "Hide" : "Open"}</button>
        </td>
      </tr>
      {expanded && (
        <tr>
          <td colSpan={5} style={{ background: "#fafbfc", padding: 8 }}>
            {worker.days.map((day) => (
              <DayEditor
                key={day.date}
                userId={worker.userId}
                day={day}
                onChanged={onChanged}
              />
            ))}
          </td>
        </tr>
      )}
    </>
  );
}

function DayEditor({
  userId,
  day,
  onChanged,
}: {
  userId: string;
  day: AdminDay;
  onChanged: () => void;
}) {
  const [timeIn, setTimeIn] = useState(day.entry?.timeIn ?? "");
  const [timeOut, setTimeOut] = useState(day.entry?.timeOut ?? "");
  const [busy, setBusy] = useState(false);
  const [rowError, setRowError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setRowError(null);
    setBusy(true);
    try {
      await action();
      onChanged();
    } catch (actionError) {
      setRowError((actionError as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const summary = day.entry
    ? day.entry.kind === "worked"
      ? `${day.entry.hours} h`
      : day.entry.kind.replace("_", " ")
    : "—";

  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", padding: "3px 0" }}>
      <span style={{ width: 96, color: day.isWeekday ? "#1a1d21" : "#9aa0a6" }}>
        {day.date}
      </span>
      <span style={{ width: 90 }}>
        {summary}
        {day.editedByAdmin && <span title="edited by admin"> ✎</span>}
      </span>
      <input
        style={{ width: 64 }}
        placeholder="07:00"
        value={timeIn}
        onChange={(e) => setTimeIn(e.target.value)}
      />
      <input
        style={{ width: 64 }}
        placeholder="16:00"
        value={timeOut}
        onChange={(e) => setTimeOut(e.target.value)}
      />
      <button
        disabled={busy || !timeIn || !timeOut}
        onClick={() =>
          run(async () => {
            if (day.entry) {
              await adminUpdateEntry(day.entry.id, { timeIn, timeOut });
            } else {
              await adminCreateEntry(userId, day.date, { timeIn, timeOut });
            }
          })
        }
      >
        Save
      </button>
      {day.entry && (
        <button
          disabled={busy}
          onClick={() => run(async () => adminDeleteEntry(day.entry!.id))}
        >
          Delete
        </button>
      )}
      {rowError && <span style={{ color: "#b3261e" }}>{rowError}</span>}
    </div>
  );
}
