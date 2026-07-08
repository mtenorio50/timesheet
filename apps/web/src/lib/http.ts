import { getSessionUser, type SessionUser } from "./auth";

/** Thrown by route helpers to short-circuit with a specific HTTP status. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export function jsonError(status: number, message: string): Response {
  return Response.json({ error: message }, { status });
}

/** Resolve the signed-in user or throw 401. */
export async function requireUser(request: Request): Promise<SessionUser> {
  const sessionUser = await getSessionUser(request);
  if (!sessionUser) {
    throw new HttpError(401, "Not signed in. Sign in and retry.");
  }
  if (!sessionUser.active) {
    throw new HttpError(403, "This account is deactivated.");
  }
  return sessionUser;
}

/** Resolve the signed-in user and require the admin role, or throw. */
export async function requireAdmin(request: Request): Promise<SessionUser> {
  const user = await requireUser(request);
  if (user.role !== "admin") {
    throw new HttpError(403, "Admins only.");
  }
  return user;
}

/**
 * Run a route body, translating HttpError and validation failures into clean
 * JSON responses so each route reads as a straight line of intent.
 */
export async function handleRoute(
  work: () => Promise<Response>,
): Promise<Response> {
  try {
    return await work();
  } catch (routeError) {
    if (routeError instanceof HttpError) {
      return jsonError(routeError.status, routeError.message);
    }
    if (routeError instanceof Error) {
      return jsonError(400, routeError.message);
    }
    return jsonError(500, "Unexpected error.");
  }
}
