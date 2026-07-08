import { getDb } from "../../../../db";
import { requireAdmin, handleRoute, HttpError } from "../../../../lib/http";
import { buildPayPeriodExport } from "../../../../lib/export";

/** GET /api/admin/export?period=current|<index> — pay-period CSV download. */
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
    const { filename, csv } = await buildPayPeriodExport(db, periodIndex);
    return new Response(csv, {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${filename}"`,
      },
    });
  });
}
