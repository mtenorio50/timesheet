import { getDb } from "../../../db";
import { requireUser, requireAdmin, handleRoute } from "../../../lib/http";
import {
  getCompanySettings,
  updateCompanySettings,
  parseSettingsUpdate,
} from "../../../lib/settings";

/** Any signed-in user may read settings (the mobile app needs break/hours config). */
export async function GET(request: Request): Promise<Response> {
  return handleRoute(async () => {
    await requireUser(request);
    const db = await getDb();
    return Response.json(await getCompanySettings(db));
  });
}

export async function PUT(request: Request): Promise<Response> {
  return handleRoute(async () => {
    await requireAdmin(request);
    const change = parseSettingsUpdate(await request.json());
    const db = await getDb();
    return Response.json(await updateCompanySettings(db, change));
  });
}
