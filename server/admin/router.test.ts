import { describe, expect, it } from "vitest";
import { adminRouter } from "./router";
import type { TrpcContext } from "../_core/context";

function caller(user: TrpcContext["user"]) {
  const context = { user } as TrpcContext;
  return adminRouter.createCaller(context);
}

describe("owner admin settings authorization", () => {
  it("rejects an unauthenticated caller before reading settings", async () => {
    await expect(caller(null).settings.read()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("rejects an ordinary signed-in player before reading settings", async () => {
    const player = { id: 42, role: "user" } as TrpcContext["user"];
    await expect(caller(player).settings.read()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("owner admin user controls authorization", () => {
  it("rejects an unauthenticated caller from user list and audit", async () => {
    await expect(caller(null).users.list()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(null).users.audit()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("rejects an ordinary player from suspend, adjust and reset", async () => {
    const player = { id: 42, role: "user" } as TrpcContext["user"];
    await expect(caller(player).users.list()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(player).users.setStatus({ userId: 7, status: "suspended" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(player).users.adjustBalance({ userId: 7, deltaPoints: 100 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(player).users.resetAccount({ userId: 7 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("rejects unauthenticated user controls before any DB access", async () => {
    await expect(caller(null).users.setStatus({ userId: 7, status: "suspended" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(null).users.adjustBalance({ userId: 7, deltaPoints: -50 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(null).users.resetAccount({ userId: 7 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
