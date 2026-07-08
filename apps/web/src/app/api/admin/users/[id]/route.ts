import { z } from "zod";
import { getDb } from "../../../../../db";
import { requireAdmin, handleRoute, HttpError } from "../../../../../lib/http";
import { setUserActive } from "../../../../../lib/users";

const patchSchema = z.object({ active: z.boolean() }).strict();

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(
  request: Request,
  context: RouteContext,
): Promise<Response> {
  return handleRoute(async () => {
    await requireAdmin(request);
    const { id } = await context.params;
    const parsed = patchSchema.safeParse(await request.json());
    if (!parsed.success) {
      throw new HttpError(400, "Send { active: boolean }.");
    }
    const db = await getDb();
    const updated = await setUserActive(db, id, parsed.data.active);
    return Response.json(updated);
  });
}
