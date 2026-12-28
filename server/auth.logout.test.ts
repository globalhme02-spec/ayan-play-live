import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "sample-user",
    email: "sample@example.com",
    name: "Sample User",
    loginMethod: "credential",
    teamRole: "credential",
    role: "user",
    status: "active",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  return {
    user,
    req: {
      protocol: "https",
      headers: {},
      secure: true,
    } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("auth.logout", () => {
  it("reports success and stays idempotent without a Better Auth session", async () => {
    const caller = appRouter.createCaller(createAuthContext());

    // No Better Auth session cookie is present in this context, so signOut
    // is a no-op server-side; the procedure must still succeed.
    const result = await caller.auth.logout();

    expect(result).toEqual({ success: true });
  });
});
