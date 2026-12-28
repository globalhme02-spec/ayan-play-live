// Runtime configuration, read at use time so tests and local tooling can
// stub values without rebuilding. Only these three values are required to
// run the app on your own server; see .env.example.
export const ENV = {
  get databaseUrl() {
    return process.env.DATABASE_URL ?? "";
  },
  /** Long random secret used by Better Auth to sign session cookies. */
  get betterAuthSecret() {
    return process.env.BETTER_AUTH_SECRET ?? "";
  },
  /** Public origin of the app, e.g. https://ayanplay.example.com (no trailing slash). */
  get appUrl() {
    return (process.env.APP_URL ?? "").replace(/\/+$/, "");
  },
  get isProduction() {
    return process.env.NODE_ENV === "production";
  },
};
