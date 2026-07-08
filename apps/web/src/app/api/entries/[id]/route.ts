import { getDb } from "../../../../db";
import { requireUser, handleRoute } from "../../../../lib/http";
import {
  getOwnEntryById,
  updateOwnWorkedEntry,
  parseWorkedEntryInput,
} from "../../../../lib/entries";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(
  request: Request,
  context: RouteContext,
): Promise<Response> {
  return handleRoute(async () => {
    const worker = await requireUser(request);
    const { id } = await context.params;
    const db = await getDb();
    const entry = await getOwnEntryById(db, worker.id, id);
    return Response.json(entry);
  });
}

export async function PATCH(
  request: Request,
  context: RouteContext,
): Promise<Response> {
  return handleRoute(async () => {
    const worker = await requireUser(request);
    const { id } = await context.params;
    const payload = parseWorkedEntryInput(await request.json());
    const db = await getDb();
    const entry = await updateOwnWorkedEntry(db, worker.id, id, payload);
    return Response.json(entry);
  });
}
