import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import type { User } from "../../drizzle/schema";
import { fromNodeHeaders } from "better-auth/node";
import { auth, syncAppUser } from "./auth";

export type AuthenticatedUser = User;

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: AuthenticatedUser | null;
};

export async function createContext(
  opts: CreateExpressContextOptions,
): Promise<TrpcContext> {
  let user: AuthenticatedUser | null = null;

  try {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(opts.req.headers) });
    if (session?.user) {
      const appUser = await syncAppUser({
        id: session.user.id,
        email: session.user.email,
        name: session.user.name,
        username: (session.user as { username?: string | null }).username ?? null,
        displayUsername:
          (session.user as { displayUsername?: string | null }).displayUsername ?? null,
      });
      // Suspended accounts are treated as signed out everywhere.
      user = appUser && appUser.status !== "suspended" ? appUser : null;
    }
  } catch (error) {
    // Authentication is optional for public procedures.
    console.error("[Auth] Session resolution failed:", error);
    user = null;
  }

  return {
    req: opts.req,
    res: opts.res,
    user,
  };
}
