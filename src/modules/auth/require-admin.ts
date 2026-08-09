import { headers as requestHeaders } from "next/headers";
import { auth, type AuthSession } from "./server";

export class AuthorizationError extends Error {
  constructor(
    message: string,
    public readonly status: 401 | 403,
  ) {
    super(message);
    this.name = "AuthorizationError";
  }
}

function hasAdminRole(role: string | string[] | null | undefined): boolean {
  const roles = Array.isArray(role) ? role : (role ?? "").split(",");
  return roles.some((candidate) => candidate.trim() === "admin");
}

export async function requireAdmin(headers?: Headers): Promise<AuthSession> {
  const session = await auth.api.getSession({
    headers: headers ?? (await requestHeaders()),
  });

  if (!session) {
    throw new AuthorizationError("Authentication required", 401);
  }

  if (!hasAdminRole(session.user.role) || session.user.banned) {
    throw new AuthorizationError("Administrator access required", 403);
  }

  return session;
}
