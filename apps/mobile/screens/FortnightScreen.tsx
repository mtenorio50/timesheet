import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Button,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  calendarDateInTimeZone,
  COMPANY_TIMEZONE,
  type PayPeriodDay,
  type PayPeriodView,
} from "@timesheet/core";
import { fetchPeriod } from "../lib/entries";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function weekdayLabel(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return WEEKDAYS[new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay()] ?? "";
}

function dayStatus(day: PayPeriodDay): string {
  if (day.entry) {
    return day.entry.kind === "worked"
      ? `${day.entry.hours} h`
      : day.entry.kind.replace("_", " ");
  }
  return day.locked ? "—" : "not logged";
}

export function FortnightScreen({
  onSignOut,
  onOpenDay,
  reloadKey,
  openTodayOnLoad = false,
  onTodayOpened,
}: {
  onSignOut: () => void;
  onOpenDay: (day: PayPeriodDay) => void;
  reloadKey: number;
  openTodayOnLoad?: boolean;
  onTodayOpened?: () => void;
}) {
  const [view, setView] = useState<PayPeriodView | null>(null);
  const [periodIndex, setPeriodIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (period: string) => {
      setLoading(true);
      setError(null);
      try {
        const loaded = await fetchPeriod(period);
        setView(loaded);
        setPeriodIndex(loaded.period.index);
      } catch (loadError) {
        setError((loadError as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    load(periodIndex === null ? "current" : String(periodIndex));
    // reloadKey bumps after an edit so the list reflects saved changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  // A tapped reminder deep-links straight to today's entry.
  useEffect(() => {
    if (!openTodayOnLoad || !view) return;
    const today = calendarDateInTimeZone(new Date(), COMPANY_TIMEZONE);
    const todayDay = view.days.find((day) => day.date === today);
    if (todayDay) onOpenDay(todayDay);
    onTodayOpened?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openTodayOnLoad, view]);

  if (loading && !view) return <ActivityIndicator style={{ marginTop: 40 }} />;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>My fortnight</Text>
        <Button title="Sign out" onPress={onSignOut} />
      </View>

      {view && (
        <>
          <View style={styles.nav}>
            <Button title="‹ Prev" onPress={() => load(String(view.period.index - 1))} />
            <Text style={styles.range}>
              {view.period.start} → {view.period.end}
              {view.isCurrent ? " (current)" : ""}
            </Text>
            <Button title="Next ›" onPress={() => load(String(view.period.index + 1))} />
          </View>

          <ScrollView style={styles.list}>
            {view.days.map((day) => (
              <Pressable
                key={day.date}
                style={styles.row}
                onPress={() => onOpenDay(day)}
              >
                <Text style={styles.rowDate}>
                  {weekdayLabel(day.date)} {day.date.slice(5)}
                </Text>
                <Text style={[styles.rowStatus, day.locked && styles.rowLocked]}>
                  {dayStatus(day)}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <Text style={styles.total}>Total: {view.totalHours} hours</Text>
        </>
      )}

      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, gap: 8 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: { fontSize: 20, fontWeight: "600" },
  nav: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: 8,
  },
  range: { fontSize: 13, color: "#5f6368" },
  list: { flexGrow: 0 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7ea",
  },
  rowDate: { fontSize: 15 },
  rowStatus: { fontSize: 15, fontWeight: "500" },
  rowLocked: { color: "#9aa0a6" },
  total: { fontSize: 16, fontWeight: "600", marginTop: 8 },
  error: { color: "#b3261e", marginTop: 8 },
});
