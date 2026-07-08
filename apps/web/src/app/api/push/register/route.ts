import { z } from "zod";
import { getDb } from "../../../../db";
import { requireUser, handleRoute, HttpError } from "../../../../lib/http";
import { registerPushToken, removePushToken } from "../../../../lib/reminders";

const tokenSchema = z.object({ token: z.string().min(1) }).strict();

function parseToken(body: unknown): string {
  const parsed = tokenSchema.safeParse(body);
  if (!parsed.success) {
    throw new HttpError(400, "Send { token: string }.");
  }
  return parsed.data.token;
}

export async function POST(request: Request): Promise<Response> {
  return handleRoute(async () => {
    const worker = await requireUser(request);
    const token = parseToken(await request.json());
    const db = await getDb();
    await registerPushToken(db, worker.id, token);
    return new Response(null, { status: 204 });
  });
}

export async function DELETE(request: Request): Promise<Response> {
  return handleRoute(async () => {
    await requireUser(request);
    const token = parseToken(await request.json());
    const db = await getDb();
    await removePushToken(db, token);
    return new Response(null, { status: 204 });
  });
}
