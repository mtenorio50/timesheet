import { and, eq, inArray } from "drizzle-orm";
import { reminderDateFor, isReminderDue } from "@timesheet/core";
import type { Database } from "../db";
import { entries, pushTokens, user } from "../db/schema";
import { getCompanySettings } from "./settings";
import { todayInCompanyZone } from "./entries";
import type { PushSender, PushMessage } from "./push-sender";

/** Register (or refresh) a device push token for a user. */
export async function registerPushToken(
  db: Database,
  userId: string,
  token: string,
): Promise<void> {
  const [existing] = await db
    .select({ id: pushTokens.id, userId: pushTokens.userId })
    .from(pushTokens)
    .where(eq(pushTokens.token, token))
    .limit(1);
  if (existing) {
    if (existing.userId !== userId) {
      // Device re-used by another worker: reassign it.
      await db
        .update(pushTokens)
        .set({ userId, lastRemindedDate: null })
        .where(eq(pushTokens.token, token));
    }
    return;
  }
  await db.insert(pushTokens).values({
    id: crypto.randomUUID(),
    userId,
    token,
  });
}

export async function removePushToken(
  db: Database,
  token: string,
): Promise<void> {
  await db.delete(pushTokens).where(eq(pushTokens.token, token));
}

export interface ReminderRunResult {
  ran: boolean;
  remindedUserIds: string[];
}

/**
 * Send a reminder to every active worker who has a registered device, has no
 * entry (worked or leave) for today, and hasn't already been reminded today.
 * Idempotent per company-day; a no-op before the reminder time or on weekends.
 */
export async function runReminders(
  db: Database,
  sender: PushSender,
  now: Date = new Date(),
): Promise<ReminderRunResult> {
  const settings = await getCompanySettings(db);
  if (!isReminderDue(now, settings.reminderTime)) {
    return { ran: false, remindedUserIds: [] };
  }

  const today = todayInCompanyZone(now);
  const reminderDate = reminderDateFor(now);

  // Active users who have a device token not yet reminded today.
  const candidates = await db
    .select({
      userId: pushTokens.userId,
      token: pushTokens.token,
      lastRemindedDate: pushTokens.lastRemindedDate,
      banned: user.banned,
    })
    .from(pushTokens)
    .innerJoin(user, eq(pushTokens.userId, user.id));

  const dueTokens = candidates.filter(
    (candidate) =>
      !candidate.banned && candidate.lastRemindedDate !== reminderDate,
  );
  if (dueTokens.length === 0) return { ran: true, remindedUserIds: [] };

  // Which of those users already logged today?
  const candidateUserIds = [...new Set(dueTokens.map((c) => c.userId))];
  const loggedRows = await db
    .select({ userId: entries.userId })
    .from(entries)
    .where(
      and(eq(entries.date, today), inArray(entries.userId, candidateUserIds)),
    );
  const loggedUserIds = new Set(loggedRows.map((row) => row.userId));

  const toRemind = dueTokens.filter((c) => !loggedUserIds.has(c.userId));
  const messages: PushMessage[] = toRemind.map((candidate) => ({
    token: candidate.token,
    title: "Royal Glass Timesheet",
    body: "You haven't logged your hours today. Tap to add them.",
    data: { screen: "today" },
  }));

  await sender.send(messages);

  // Mark reminded so a re-run today is a no-op.
  const remindedTokens = toRemind.map((c) => c.token);
  if (remindedTokens.length > 0) {
    await db
      .update(pushTokens)
      .set({ lastRemindedDate: reminderDate })
      .where(inArray(pushTokens.token, remindedTokens));
  }

  return {
    ran: true,
    remindedUserIds: [...new Set(toRemind.map((c) => c.userId))],
  };
}
