import { getSessionUser } from "../../../lib/auth";

export async function GET(request: Request): Promise<Response> {
  const sessionUser = await getSessionUser(request);
  if (!sessionUser) {
    return Response.json(
      { error: "Not signed in. Sign in and retry with a valid session." },
      { status: 401 },
    );
  }
  return Response.json(sessionUser);
}
