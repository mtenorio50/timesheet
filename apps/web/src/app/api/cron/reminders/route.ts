import { getDb } from "../../../../db";
import { handleRoute, jsonError } from "../../../../lib/http";
import { runReminders } from "../../../../lib/reminders";
import { expoPushSender } from "../../../../lib/push-sender";

/**
 * Reminder trigger, meant to be polled by an external scheduler (e.g. a cron
 * hitting this URL every ~15 min on weekdays). Protected by a shared secret in
 * the `authorization: Bearer <CRON_SECRET>` header. runReminders is a no-op
 * until the company reminder time and idempotent per day, so over-polling is
 * safe.
 */
export async function POST(request: Request): Promise<Response> {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return jsonError(500, "CRON_SECRET is not configured.");
  }
  const provided = request.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "");
  if (provided !== cronSecret) {
    return jsonError(401, "Invalid cron secret.");
  }

  return handleRoute(async () => {
    const db = await getDb();
    const result = await runReminders(db, expoPushSender);
    return Response.json(result);
  });
}
