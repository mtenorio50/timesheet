import { getDb } from "../../../db";
import { requireUser, handleRoute, HttpError } from "../../../lib/http";
import {
  createWorkedEntry,
  parseCreateEntryInput,
  getPayPeriodView,
} from "../../../lib/entries";

/** GET /api/entries?period=current|<index> — the signed-in worker's fortnight. */
export async function GET(request: Request): Promise<Response> {
  return handleRoute(async () => {
    const worker = await requireUser(request);
    const periodParam =
      new URL(request.url).searchParams.get("period") ?? "current";
    const periodIndex = parsePeriodParam(periodParam);
    const db = await getDb();
    const view = await getPayPeriodView(db, worker, periodIndex);
    return Response.json(view);
  });
}

export async function POST(request: Request): Promise<Response> {
  return handleRoute(async () => {
    const worker = await requireUser(request);
    const payload = parseCreateEntryInput(await request.json());
    const db = await getDb();
    const entry = await createWorkedEntry(db, worker, payload);
    return Response.json(entry, { status: 201 });
  });
}

function parsePeriodParam(value: string): number | "current" {
  if (value === "current") return "current";
  const index = Number(value);
  if (!Number.isInteger(index)) {
    throw new HttpError(
      400,
      `Invalid period "${value}": use "current" or an integer index.`,
    );
  }
  return index;
}
