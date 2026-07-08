import { getDb } from "../../../../db";
import { getAuth } from "../../../../lib/auth";
import { requireAdmin, handleRoute } from "../../../../lib/http";
import { listUsers, createUserAccount, parseCreateUser } from "../../../../lib/users";

export async function GET(request: Request): Promise<Response> {
  return handleRoute(async () => {
    await requireAdmin(request);
    const db = await getDb();
    return Response.json(await listUsers(db));
  });
}

export async function POST(request: Request): Promise<Response> {
  return handleRoute(async () => {
    await requireAdmin(request);
    const payload = parseCreateUser(await request.json());
    const db = await getDb();
    const auth = await getAuth();
    const created = await createUserAccount(auth, db, payload);
    return Response.json(created, { status: 201 });
  });
}
