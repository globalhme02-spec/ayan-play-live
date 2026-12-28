import type { CookieOptions, Request } from "express";

/**
 * Session-cookie options for a self-hosted deployment.
 * SameSite=Lax keeps the cookie working on your own domain (including a
 * plain-HTTP local/LAN deploy); Secure is added only when the request
 * actually arrives over HTTPS (directly or via a trusted proxy), so local
 * HTTP testing is not broken by an always-Secure cookie.
 */
export function getSessionCookieOptions(req: Request): CookieOptions {
  const secure = req.secure || req.headers["x-forwarded-proto"] === "https";
  return { httpOnly: true, path: "/", sameSite: "lax", secure };
}
