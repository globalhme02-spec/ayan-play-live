import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { appRouter } from "../routers";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./auth";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";

async function startServer() {
  const app = express();
  const server = createServer(app);
  // Behind a reverse proxy (nginx/Caddy/Cloudflare), trust the first hop so
  // req.secure / forwarded proto are correct for cookie flags.
  app.set("trust proxy", 1);

  // Better Auth handler must run before the JSON body parser: it reads the
  // raw request body itself.
  app.all("/api/auth/*", toNodeHandler(auth));

  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  // Liveness probe for your own host / uptime monitor. Intentionally does
  // not touch the database, so it stays truthful about process health.
  app.get("/api/health", (_req, res) =>
    res.json({ status: "ok", service: "ayan-play", time: new Date().toISOString() }),
  );

  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    }),
  );

  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = Number(process.env.PORT || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  server.on("error", (error) => {
    console.error("Server failed:", error.message);
    process.exit(1);
  });
  server.listen(port, "0.0.0.0", () => console.log(`Server listening on port ${port}`));
}

startServer().catch((error) => {
  console.error(error);
  process.exit(1);
});
