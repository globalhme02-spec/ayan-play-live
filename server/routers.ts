import { publicProcedure, router } from "./_core/trpc";
import { adminRouter } from "./admin/router";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "./_core/auth";
import { gamesRouter } from "./games/router";
import { paymentsRouter } from "./payments/router";

export const appRouter = router({
  games: gamesRouter,
  payments: paymentsRouter,
  admin: adminRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(async ({ ctx }) => {
      // Delegate to Better Auth so the session row + cookie are cleared too.
      try {
        await auth.api.signOut({ headers: fromNodeHeaders(ctx.req.headers) });
      } catch {
        // No active Better Auth session is fine: logout stays idempotent.
      }
      return { success: true } as const;
    }),
  }),
});

export type AppRouter = typeof appRouter;
