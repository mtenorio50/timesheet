"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import type { CompanySettings } from "@timesheet/core";
import { fetchSettings, saveSettings } from "../../../lib/admin-client";

export default function SettingsPage() {
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchSettings()
      .then(setSettings)
      .catch((loadError: Error) => setError(loadError.message));
  }, []);

  function edit<K extends keyof CompanySettings>(
    key: K,
    value: CompanySettings[K],
  ) {
    setSettings((current) => (current ? { ...current, [key]: value } : current));
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    if (!settings) return;
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const saved = await saveSettings(settings);
      setSettings(saved);
      setMessage("Saved.");
    } catch (saveError) {
      setError((saveError as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (error && !settings) {
    return <main style={{ padding: 24, color: "#b3261e" }}>{error}</main>;
  }
  if (!settings) return <main style={{ padding: 24 }}>Loading…</main>;

  return (
    <main style={{ maxWidth: 480, margin: "5vh auto", padding: 24 }}>
      <Link href="/dashboard">‹ Dashboard</Link>
      <h1 style={{ fontSize: 22 }}>Company settings</h1>

      <form onSubmit={handleSave} style={{ display: "grid", gap: 12 }}>
        <label>
          Pay-period anchor date
          <input
            type="date"
            value={settings.anchorDate}
            onChange={(e) => edit("anchorDate", e.target.value)}
            style={{ display: "block", width: "100%", padding: 8 }}
          />
        </label>
        <label>
          Standard day hours (paid leave day)
          <input
            type="number"
            step="0.25"
            min="0"
            value={settings.standardDayHours}
            onChange={(e) => edit("standardDayHours", Number(e.target.value))}
            style={{ display: "block", width: "100%", padding: 8 }}
          />
        </label>
        <label>
          Reminder time (24h)
          <input
            type="time"
            value={settings.reminderTime}
            onChange={(e) => edit("reminderTime", e.target.value)}
            style={{ display: "block", width: "100%", padding: 8 }}
          />
        </label>
        <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input
            type="checkbox"
            checked={settings.breakDeductionEnabled}
            onChange={(e) => edit("breakDeductionEnabled", e.target.checked)}
          />
          Deduct unpaid breaks from worked hours
        </label>
        <button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save settings"}
        </button>
        {error && <p style={{ color: "#b3261e" }}>{error}</p>}
        {message && <p style={{ color: "#1e8e3e" }}>{message}</p>}
      </form>
    </main>
  );
}
