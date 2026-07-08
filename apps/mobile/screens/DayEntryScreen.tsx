import { useMemo, useState } from "react";
import { Button, StyleSheet, Text, TextInput, View } from "react-native";
import {
  computeWorkedHours,
  type TimeEntry,
  type PayPeriodDay,
} from "@timesheet/core";
import { saveEntry, deleteEntry } from "../lib/entries";

function useLivePreview(timeIn: string, timeOut: string): string {
  return useMemo(() => {
    try {
      return `${computeWorkedHours({ timeIn, timeOut })} hours`;
    } catch {
      return "Enter start and finish as HH:mm";
    }
  }, [timeIn, timeOut]);
}

export function DayEntryScreen({
  day,
  onBack,
  onChanged,
}: {
  day: PayPeriodDay;
  onBack: () => void;
  onChanged: () => void;
}) {
  const existing: TimeEntry | null = day.entry;
  const [timeIn, setTimeIn] = useState(existing?.timeIn ?? "");
  const [timeOut, setTimeOut] = useState(existing?.timeOut ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const preview = useLivePreview(timeIn, timeOut);

  async function run(action: () => Promise<void>) {
    setError(null);
    setBusy(true);
    try {
      await action();
      onChanged();
      onBack();
    } catch (actionError) {
      setError((actionError as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Button title="‹ Back" onPress={onBack} />
        <Text style={styles.title}>{day.date}</Text>
      </View>

      {day.locked ? (
        <Text style={styles.locked}>
          This day is in a locked pay period. Ask an admin to change it.
        </Text>
      ) : (
        <>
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
          <Button
            title={busy ? "Saving…" : existing ? "Update entry" : "Save entry"}
            onPress={() =>
              run(async () => {
                await saveEntry(
                  day.date,
                  { timeIn, timeOut, notes: notes.trim() || null },
                  existing?.id,
                );
              })
            }
            disabled={busy || !timeIn || !timeOut}
          />
          {existing && (
            <View style={styles.deleteRow}>
              <Button
                title="Delete entry"
                color="#b3261e"
                onPress={() =>
                  run(async () => {
                    await deleteEntry(existing.id);
                  })
                }
                disabled={busy}
              />
            </View>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 8 },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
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
  preview: { fontSize: 16, fontWeight: "600", marginTop: 8 },
  error: { color: "#b3261e", marginTop: 8 },
  locked: { color: "#5f6368", marginTop: 16, fontSize: 15 },
  deleteRow: { marginTop: 12 },
});
