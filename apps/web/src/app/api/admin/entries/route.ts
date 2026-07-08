import { getDb } from "../../../../db";
import { requireAdmin, handleRoute, HttpError } from "../../../../lib/http";
import { adminCreateEntryForUser, parseCreateEntryInput } from "../../../../lib/entries";
import { getAdminOverview } from "../../../../lib/admin-entries";

/** GET /api/admin/entries?period=current|<index> — all workers' fortnight. */
export async function GET(request: Request): Promise<Response> {
  return handleRoute(async () => {
    await requireAdmin(request);
    const periodParam =
      new URL(request.url).searchParams.get("period") ?? "current";
    const periodIndex =
      periodParam === "current" ? "current" : Number(periodParam);
    if (periodIndex !== "current" && !Number.isInteger(periodIndex)) {
      throw new HttpError(400, `Invalid period "${periodParam}".`);
    }
    const db = await getDb();
    return Response.json(await getAdminOverview(db, periodIndex));
  });
}

/** POST /api/admin/entries { userId, date, ...worked|leave } — create for a worker. */
export async function POST(request: Request): Promise<Response> {
  return handleRoute(async () => {
    const admin = await requireAdmin(request);
    const body = (await request.json()) as Record<string, unknown>;
    const { userId, ...entryFields } = body;
    if (typeof userId !== "string" || userId.length === 0) {
      throw new HttpError(400, "Provide the worker's userId.");
    }
    const payload = parseCreateEntryInput(entryFields);
    const db = await getDb();
    const entry = await adminCreateEntryForUser(db, admin, userId, payload);
    return Response.json(entry, { status: 201 });
  });
}
