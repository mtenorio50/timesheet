import { getDb } from "../../../../db";
import { requireUser, handleRoute } from "../../../../lib/http";
import { getEntryForUserOnDate, todayInCompanyZone } from "../../../../lib/entries";

export async function GET(request: Request): Promise<Response> {
  return handleRoute(async () => {
    const worker = await requireUser(request);
    const db = await getDb();
    const entry = await getEntryForUserOnDate(
      db,
      worker.id,
      todayInCompanyZone(),
    );
    return Response.json({ date: todayInCompanyZone(), entry });
  });
}
