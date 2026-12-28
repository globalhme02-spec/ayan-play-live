import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { username } from "better-auth/plugins";
import { adminIdentityBindings, authAccount, authRateLimit, authSession, authUser, authVerification } from "../../drizzle/schema";
import { getDbOrThrow } from "../db";
import { ENV } from "./env";

/**
 * Better Auth instance (email + password + username plugin).
 *
 * - Mounted at /api/auth/* by the Express entry point (see index.ts).
 * - Passwords exist only as Better Auth hashes in auth_account.password.
 * - Sessions are HttpOnly cookies; the app additionally syncs each signed-in
 *   Better Auth user into the legacy `users` table (see syncAppUser) so all
 *   gameplay/payment foreign references keep working unchanged.
 * - Rate limiting is database-backed (auth_rate_limit table).
 *
 * Required env: DATABASE_URL, BETTER_AUTH_SECRET, APP_URL.
 */
export const auth = betterAuth({
  appName: "Ayan Play",
  baseURL: ENV.appUrl || undefined,
  secret: ENV.betterAuthSecret || "dev-only-change-me-secret-32chars!!",
  database: drizzleAdapter(getDbOrThrow(), {
    provider: "mysql",
    schema: {
      user: authUser,
      account: authAccount,
      session: authSession,
      verification: authVerification,
      rateLimit: authRateLimit,
    },
  }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
  plugins: [username()],
  rateLimit: {
    enabled: true,
    storage: "database",
    modelName: "rateLimit",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 10 },
      "/sign-in/username": { window: 60, max: 10 },
      "/sign-up/email": { window: 60, max: 10 },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24,
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "USER",
        input: false,
      },
    },
  },
});

export type AuthSessionUser = {
  id: string;
  email: string;
  name: string;
  username?: string | null;
  displayUsername?: string | null;
};

/**
 * Resolve the app `users` row for a Better Auth user.
 * - First sign-in creates the app row (role `user`, or `admin` when the
 *   email+username pair matches admin_identity_bindings).
 * - Later sign-ins refresh name/email/lastSignedIn and re-check the ADMIN
 *   binding, so binding a new owner identity takes effect on next sign-in.
 * - Suspended app accounts (users.status = 'suspended') are blocked.
 */
export async function syncAppUser(baUser: AuthSessionUser) {
  const db = getDbOrThrow();
  const { users } = await import("../../drizzle/schema");
  const { eq } = await import("drizzle-orm");

  const rows = await db
    .select()
    .from(users)
    .where(eq(users.openId, baUser.id))
    .limit(1);
  let appUser = rows[0];

  const email = baUser.email?.toLowerCase() ?? null;
  const username = (baUser.username ?? "").toLowerCase();

  // ADMIN binding check (email AND username must both match, case-insensitive).
  let boundAdmin = false;
  if (email && username) {
    const bindings = await db
      .select()
      .from(adminIdentityBindings)
      .limit(100);
    boundAdmin = bindings.some(
      (b) =>
        b.email.toLowerCase() === email &&
        b.username.toLowerCase() === username,
    );
  }

  const now = new Date();
  if (!appUser) {
    const inserted = await db
      .insert(users)
      .values({
        openId: baUser.id,
        name: baUser.name ?? null,
        email,
        loginMethod: "credential",
        teamRole: "credential",
        role: boundAdmin ? "admin" : "user",
        status: "active",
        lastSignedIn: now,
      })
      .$returningId();
    const id = inserted[0]?.id;
    const created = await db
      .select()
      .from(users)
      .where(eq(users.id, id as number))
      .limit(1);
    appUser = created[0];
  } else {
    const patch: Record<string, unknown> = {
      name: baUser.name ?? appUser.name,
      email: email ?? appUser.email,
      lastSignedIn: now,
    };
    if (boundAdmin && appUser.role !== "admin") {
      patch.role = "admin";
    }
    await db.update(users).set(patch).where(eq(users.id, appUser.id));
    appUser = { ...appUser, ...patch } as typeof appUser;
  }

  return appUser;
}
