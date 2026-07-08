import { getDb } from "../../../db";
import { requireUser, handleRoute } from "../../../lib/http";
import {
  createTodayWorkedEntry,
  parseWorkedEntryInput,
} from "../../../lib/entries";

export async function POST(request: Request): Promise<Response> {
  return handleRoute(async () => {
    const worker = await requireUser(request);
    const payload = parseWorkedEntryInput(await request.json());
    const db = await getDb();
    const entry = await createTodayWorkedEntry(db, worker.id, payload);
    return Response.json(entry, { status: 201 });
  });
}
