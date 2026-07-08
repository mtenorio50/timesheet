import { describe, it, expect, beforeAll } from "vitest";
import { eq } from "drizzle-orm";
import { seedDatabase, createWorkerAndSignIn } from "../helpers";
import { getDb } from "../../src/db";
import { user, entries } from "../../src/db/schema";
import { registerPushToken, runReminders } from "../../src/lib/reminders";
import { setUserActive } from "../../src/lib/users";
import type { PushSender, PushMessage } from "../../src/lib/push-sender";

// Thursday 2026-07-09, 17:30 NZST — after the default 17:00 reminder time.
const DUE = new Date("2026-07-09T05:30:00Z");
const BEFORE_TIME = new Date("2026-07-09T03:00:00Z"); // 15:00 NZST Thu
const WEEKEND = new Date("2026-07-11T06:00:00Z"); // 18:00 NZST Sat
const TODAY_NZ = "2026-07-09";

class RecordingSender implements PushSender {
  sent: PushMessage[] = [];
  async send(messages: PushMessage[]): Promise<void> {
    this.sent.push(...messages);
  }
}

async function userIdByEmail(email: string): Promise<string> {
  const db = await getDb();
  const [row] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, email))
    .limit(1);
  return row!.id;
}

let noEntryId: string;
let loggedId: string;
let inactiveId: string;

describe("reminders", () => {
  beforeAll(async () => {
    await seedDatabase();
    const db = await getDb();

    await createWorkerAndSignIn({
      name: "No Entry",
      email: "noentry@rg.example",
      password: "worker-pass-12345",
    });
    await createWorkerAndSignIn({
      name: "Logged",
      email: "logged@rg.example",
      password: "worker-pass-12345",
    });
    await createWorkerAndSignIn({
      name: "Inactive",
      email: "inactive@rg.example",
      password: "worker-pass-12345",
    });

    noEntryId = await userIdByEmail("noentry@rg.example");
    loggedId = await userIdByEmail("logged@rg.example");
    inactiveId = await userIdByEmail("inactive@rg.example");

    await registerPushToken(db, noEntryId, "ExponentPushToken[no-entry]");
    await registerPushToken(db, loggedId, "ExponentPushToken[logged]");
    await registerPushToken(db, inactiveId, "ExponentPushToken[inactive]");

    // "Logged" already has an entry for today NZ.
    await db.insert(entries).values({
      id: crypto.randomUUID(),
      userId: loggedId,
      date: TODAY_NZ,
      kind: "worked",
      timeIn: "07:00",
      timeOut: "16:00",
      updatedBy: loggedId,
    });

    await setUserActive(db, inactiveId, false);
  });

  it("reminds only active workers with a token and no entry today", async () => {
    const db = await getDb();
    const sender = new RecordingSender();
    const result = await runReminders(db, sender, DUE);

    expect(result.ran).toBe(true);
    expect(result.remindedUserIds).toContain(noEntryId);
    expect(result.remindedUserIds).not.toContain(loggedId);
    expect(result.remindedUserIds).not.toContain(inactiveId);
    expect(sender.sent).toHaveLength(1);
    expect(sender.sent[0]!.token).toBe("ExponentPushToken[no-entry]");
    expect(sender.sent[0]!.data).toEqual({ screen: "today" });
  });

  it("is idempotent — a second run the same day sends nothing more", async () => {
    const db = await getDb();
    const sender = new RecordingSender();
    const result = await runReminders(db, sender, DUE);
    expect(result.remindedUserIds).toHaveLength(0);
    expect(sender.sent).toHaveLength(0);
  });

  it("does not run before the reminder time", async () => {
    const db = await getDb();
    const sender = new RecordingSender();
    const result = await runReminders(db, sender, BEFORE_TIME);
    expect(result.ran).toBe(false);
    expect(sender.sent).toHaveLength(0);
  });

  it("does not run on weekends", async () => {
    const db = await getDb();
    const sender = new RecordingSender();
    const result = await runReminders(db, sender, WEEKEND);
    expect(result.ran).toBe(false);
  });
});
