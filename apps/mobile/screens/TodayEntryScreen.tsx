import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Button,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { computeWorkedHours, type TimeEntry } from "@timesheet/core";
import {
  fetchToday,
  createTodayEntry,
  updateEntry,
} from "../lib/entries";

/** Live hours preview: a number when the range is valid, else a hint. */
function useLivePreview(timeIn: string, timeOut: string): string {
  return useMemo(() => {
    try {
      return `${computeWorkedHours({ timeIn, timeOut })} hours`;
    } catch {
      return "Enter start and finish as HH:mm";
    }
  }, [timeIn, timeOut]);
}

export function TodayEntryScreen({ onSignOut }: { onSignOut: () => void }) {
  const [loading, setLoading] = useState(true);
  const [today, setToday] = useState<string>("");
  const [existing, setExisting] = useState<TimeEntry | null>(null);
  const [timeIn, setTimeIn] = useState("");
  const [timeOut, setTimeOut] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const preview = useLivePreview(timeIn, timeOut);

  useEffect(() => {
    let cancelled = false;
    fetchToday()
      .then((result) => {
        if (cancelled) return;
        setToday(result.date);
        applyEntry(result.entry);
      })
      .catch((loadError: Error) => !cancelled && setError(loadError.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  function applyEntry(entry: TimeEntry | null) {
    setExisting(entry);
    setTimeIn(entry?.timeIn ?? "");
    setTimeOut(entry?.timeOut ?? "");
    setNotes(entry?.notes ?? "");
  }

  async function handleSave() {
    setError(null);
    setMessage(null);
    setSaving(true);
    try {
      const input = { timeIn, timeOut, notes: notes.trim() || null };
      const saved = existing
        ? await updateEntry(existing.id, input)
        : await createTodayEntry(input);
      applyEntry(saved);
      setMessage(`Saved — ${saved.hours} hours.`);
    } catch (saveError) {
      setError((saveError as Error).message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <ActivityIndicator style={{ marginTop: 40 }} />;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Today — {today}</Text>
        <Button title="Sign out" onPress={onSignOut} />
      </View>

      <Text style={styles.label}>Time in</Text>
      <TextInput
        style={styles.input}
        placeholder="07:00"
        value={timeIn}
        onChangeText={setTimeIn}
        keyboardType="numbers-and-punctuation"
        maxLength={5}
      />

      <Text style={styles.label}>Time out</Text>
      <TextInput
        style={styles.input}
        placeholder="16:00"
        value={timeOut}
        onChangeText={setTimeOut}
        keyboardType="numbers-and-punctuation"
        maxLength={5}
      />

      <Text style={styles.preview}>{preview}</Text>

      <Text style={styles.label}>Notes (optional)</Text>
      <TextInput
        style={[styles.input, styles.notes]}
        placeholder="Where you were, anything unusual…"
        value={notes}
        onChangeText={setNotes}
        multiline
      />

      {error && <Text style={styles.error}>{error}</Text>}
      {message && <Text style={styles.success}>{message}</Text>}

      <Button
        title={saving ? "Saving…" : existing ? "Update entry" : "Save entry"}
        onPress={handleSave}
        disabled={saving || !timeIn || !timeOut}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 8 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  title: { fontSize: 20, fontWeight: "600" },
  label: { fontSize: 13, color: "#5f6368", marginTop: 8 },
  input: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#d0d4d9",
    borderRadius: 6,
    padding: 12,
    fontSize: 16,
  },
  notes: { minHeight: 64, textAlignVertical: "top" },
  preview: { fontSize: 16, fontWeight: "600", color: "#1a1d21", marginTop: 8 },
  error: { color: "#b3261e", marginTop: 8 },
  success: { color: "#1e8e3e", marginTop: 8 },
});
