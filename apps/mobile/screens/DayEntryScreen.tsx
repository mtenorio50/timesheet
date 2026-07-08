import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  computeWorkedHours,
  LEAVE_KINDS,
  type LeaveKind,
  type TimeEntry,
  type PayPeriodDay,
} from "@timesheet/core";
import {
  saveEntry,
  deleteEntry,
  fetchSettings,
  type EntrySavePayload,
} from "../lib/entries";

type Mode = "worked" | "leave";

const LEAVE_LABELS: Record<LeaveKind, string> = {
  annual_leave: "Annual leave",
  sick: "Sick",
  public_holiday: "Public holiday",
  unpaid: "Unpaid",
};

function useLivePreview(
  timeIn: string,
  timeOut: string,
  breakMinutes: number | undefined,
): string {
  return useMemo(() => {
    try {
      return `${computeWorkedHours({ timeIn, timeOut, breakMinutes })} hours`;
    } catch {
      return "Enter start and finish as HH:mm";
    }
  }, [timeIn, timeOut, breakMinutes]);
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
  const startMode: Mode =
    existing && existing.kind !== "worked" ? "leave" : "worked";
  const [mode, setMode] = useState<Mode>(startMode);
  const [timeIn, setTimeIn] = useState(existing?.timeIn ?? "");
  const [timeOut, setTimeOut] = useState(existing?.timeOut ?? "");
  const [leaveKind, setLeaveKind] = useState<LeaveKind>(
    existing && existing.kind !== "worked"
      ? (existing.kind as LeaveKind)
      : "annual_leave",
  );
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [breakMinutes, setBreakMinutes] = useState(
    existing?.breakMinutes != null ? String(existing.breakMinutes) : "",
  );
  const [breakEnabled, setBreakEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchSettings()
      .then((settings) => setBreakEnabled(settings.breakDeductionEnabled))
      .catch(() => setBreakEnabled(false));
  }, []);

  const parsedBreak = breakEnabled ? Number(breakMinutes) || 0 : undefined;
  const preview = useLivePreview(timeIn, timeOut, parsedBreak);
  const canSave =
    !busy && (mode === "leave" || (timeIn.length > 0 && timeOut.length > 0));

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

  function buildPayload(): EntrySavePayload {
    const trimmedNotes = notes.trim() || null;
    if (mode === "leave") {
      return { kind: leaveKind, notes: trimmedNotes };
    }
    return {
      timeIn,
      timeOut,
      notes: trimmedNotes,
      ...(breakEnabled ? { breakMinutes: Number(breakMinutes) || 0 } : {}),
    };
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
          <View style={styles.modeRow}>
            <ModeTab
              label="Worked"
              active={mode === "worked"}
              onPress={() => setMode("worked")}
            />
            <ModeTab
              label="Leave"
              active={mode === "leave"}
              onPress={() => setMode("leave")}
            />
          </View>

          {mode === "worked" ? (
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
              {breakEnabled && (
                <>
                  <Text style={styles.label}>Unpaid break (minutes)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="30"
                    value={breakMinutes}
                    onChangeText={setBreakMinutes}
                    keyboardType="number-pad"
                    maxLength={3}
                  />
                </>
              )}
              <Text style={styles.preview}>{preview}</Text>
            </>
          ) : (
            <View style={styles.leaveList}>
              {LEAVE_KINDS.map((kind) => (
                <Pressable
                  key={kind}
                  style={[styles.leaveOption, leaveKind === kind && styles.leaveActive]}
                  onPress={() => setLeaveKind(kind)}
                >
                  <Text
                    style={leaveKind === kind ? styles.leaveActiveText : undefined}
                  >
                    {LEAVE_LABELS[kind]}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}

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
                await saveEntry(day.date, buildPayload(), existing?.id);
              })
            }
            disabled={!canSave}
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

function ModeTab({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={[styles.modeTab, active && styles.modeTabActive]}
      onPress={onPress}
    >
      <Text style={active ? styles.modeTabActiveText : undefined}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 8 },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: { fontSize: 20, fontWeight: "600" },
  modeRow: { flexDirection: "row", gap: 8, marginVertical: 8 },
  modeTab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#d0d4d9",
  },
  modeTabActive: { backgroundColor: "#1a73e8", borderColor: "#1a73e8" },
  modeTabActiveText: { color: "#fff", fontWeight: "600" },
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
  leaveList: { gap: 8, marginTop: 4 },
  leaveOption: {
    padding: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#d0d4d9",
    backgroundColor: "#fff",
  },
  leaveActive: { borderColor: "#1a73e8", backgroundColor: "#e8f0fe" },
  leaveActiveText: { fontWeight: "600", color: "#1a73e8" },
  error: { color: "#b3261e", marginTop: 8 },
  locked: { color: "#5f6368", marginTop: 16, fontSize: 15 },
  deleteRow: { marginTop: 12 },
});
