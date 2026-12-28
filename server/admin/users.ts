import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "../db";
import {
  adminAuditLog,
  authLoginControls,
  blackjackHands,
  users,
  walletLedger,
  wallets,
} from "../../drizzle/schema";
import { getArcadeSettings } from "../games/settings";

/**
 * Owner account controls: user list, suspend/unsuspend, manual virtual-points
 * balance adjustment and account reset. Every action runs in ONE transaction
 * together with its wallet-ledger row (balance changes) and an append-only
 * admin audit row, so the panel can never change a balance silently.
 * No credential material (password/PIN/OTP) is read, stored or logged here.
 */

export class AdminUsersError extends Error {
  code: "BAD_REQUEST" | "NOT_FOUND" | "CONFLICT";
  constructor(code: AdminUsersError["code"], message: string) {
    super(message);
    this.code = code;
  }
}

function affectedRows(result: unknown): number {
  const header = Array.isArray(result) ? result[0] : result;
  const n = (header as { affectedRows?: unknown } | null)?.affectedRows;
  return typeof n === "number" ? n : 0;
}

const cleanNote = (note?: string | null) => (note ? note.trim().slice(0, 240) || null : null);

export async function listUsersForAdmin(limit = 100) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      status: users.status,
      createdAt: users.createdAt,
      lastSignedIn: users.lastSignedIn,
      balance: wallets.balance,
    })
    .from(users)
    .leftJoin(wallets, eq(wallets.userId, users.id))
    .orderBy(desc(users.id))
    .limit(limit);
  return rows.map((r) => ({ ...r, balance: r.balance ?? 0 }));
}

export async function listAdminAudit(limit = 50) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  return db.select().from(adminAuditLog).orderBy(desc(adminAuditLog.id)).limit(limit);
}

type DbClient = NonNullable<Awaited<ReturnType<typeof getDb>>>;
type TxClient = Parameters<Parameters<DbClient["transaction"]>[0]>[0];

async function loadTargetOrFail(tx: TxClient, targetUserId: number) {
  const rows = await tx.select().from(users).where(eq(users.id, targetUserId)).limit(1);
  if (!rows[0]) throw new AdminUsersError("NOT_FOUND", "Player account not found.");
  return rows[0];
}

export async function setUserStatus(
  actorUserId: number,
  targetUserId: number,
  status: "active" | "suspended",
  note?: string | null,
) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const clean = cleanNote(note);
  return db.transaction(async (tx) => {
    const target = await loadTargetOrFail(tx, targetUserId);
    if (status === "suspended" && target.id === actorUserId) {
      throw new AdminUsersError("BAD_REQUEST", "You cannot suspend your own admin account.");
    }
    if (status === "suspended" && target.role === "admin") {
      throw new AdminUsersError("BAD_REQUEST", "Admin accounts cannot be suspended from this panel.");
    }
    if (target.status === status) {
      throw new AdminUsersError("CONFLICT", `This account is already ${status}.`);
    }
    const updated = await tx.update(users).set({ status }).where(eq(users.id, targetUserId));
    if (affectedRows(updated) !== 1) throw new Error("Account status update failed.");
    await tx.insert(adminAuditLog).values({
      actorUserId,
      targetUserId,
      action: status === "suspended" ? "USER_SUSPENDED" : "USER_UNSUSPENDED",
      amountPoints: 0,
      balanceAfter: null,
      note: clean,
    });
    return { id: targetUserId, status };
  });
}

export async function adjustBalance(
  actorUserId: number,
  targetUserId: number,
  deltaPoints: number,
  note?: string | null,
) {
  if (!Number.isInteger(deltaPoints) || deltaPoints === 0 || Math.abs(deltaPoints) > 1_000_000) {
    throw new AdminUsersError("BAD_REQUEST", "Adjustment must be a whole number between -1,000,000 and 1,000,000 (not zero).");
  }
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const settings = await getArcadeSettings();
  const clean = cleanNote(note);
  const magnitude = Math.abs(deltaPoints);
  return db.transaction(async (tx) => {
    const target = await loadTargetOrFail(tx, targetUserId);
    void target;
    const walletRows = await tx.select().from(wallets).where(eq(wallets.userId, targetUserId)).limit(1);
    let wallet = walletRows[0];
    if (!wallet) {
      await tx.insert(wallets).values({ userId: targetUserId, balance: settings.startingBalance });
      const created = await tx.select().from(wallets).where(eq(wallets.userId, targetUserId)).limit(1);
      wallet = created[0];
    }
    if (!wallet) throw new Error("Wallet could not be prepared for this adjustment.");

    if (deltaPoints > 0) {
      const updated = await tx.update(wallets)
        .set({ balance: sql`${wallets.balance} + ${deltaPoints}` })
        .where(eq(wallets.id, wallet.id));
      if (affectedRows(updated) !== 1) throw new Error("Wallet update failed while adjusting balance.");
    } else {
      const updated = await tx.update(wallets)
        .set({ balance: sql`${wallets.balance} - ${magnitude}` })
        .where(and(eq(wallets.id, wallet.id), sql`${wallets.balance} >= ${magnitude}`));
      if (affectedRows(updated) !== 1) {
        throw new AdminUsersError("BAD_REQUEST", "The player does not have enough points for this deduction.");
      }
    }
    const afterRows = await tx.select().from(wallets).where(eq(wallets.userId, targetUserId)).limit(1);
    const balanceAfter = afterRows[0]?.balance ?? wallet.balance;
    await tx.insert(walletLedger).values({
      userId: targetUserId,
      entryType: deltaPoints > 0 ? "CREDIT" : "DEBIT",
      amountPoints: magnitude,
      balanceAfter,
      reference: `admin-adjust:${actorUserId}:${Date.now()}`,
      note: clean ? `Admin adjustment: ${clean}` : "Admin manual balance adjustment",
    });
    await tx.insert(adminAuditLog).values({
      actorUserId,
      targetUserId,
      action: "BALANCE_ADJUSTED",
      amountPoints: deltaPoints,
      balanceAfter,
      note: clean,
    });
    return { userId: targetUserId, deltaPoints, balanceAfter };
  });
}

/**
 * Account reset: wallet returns to the current starting balance, the daily
 * refill lock and any open blackjack hand are cleared, a locked sign-in
 * counter (by email) is cleared and the account is re-activated.
 * Game history and ledger rows are preserved (audit trail stays intact);
 * the password itself is never touched or exposed.
 */
export async function resetAccount(
  actorUserId: number,
  targetUserId: number,
  note?: string | null,
) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const settings = await getArcadeSettings();
  const clean = cleanNote(note);
  return db.transaction(async (tx) => {
    const target = await loadTargetOrFail(tx, targetUserId);
    if (target.role === "admin") {
      throw new AdminUsersError("BAD_REQUEST", "Admin accounts cannot be reset from this panel.");
    }
    const walletRows = await tx.select().from(wallets).where(eq(wallets.userId, targetUserId)).limit(1);
    let balanceBefore = walletRows[0]?.balance ?? 0;
    if (!walletRows[0]) {
      await tx.insert(wallets).values({ userId: targetUserId, balance: settings.startingBalance });
      balanceBefore = settings.startingBalance;
    }
    const delta = settings.startingBalance - balanceBefore;
    const updated = await tx.update(wallets)
      .set({ balance: settings.startingBalance, lastRefillDate: null })
      .where(eq(wallets.userId, targetUserId));
    if (affectedRows(updated) !== 1) throw new Error("Wallet reset failed.");
    if (delta !== 0) {
      await tx.insert(walletLedger).values({
        userId: targetUserId,
        entryType: "ADJUSTMENT",
        amountPoints: Math.abs(delta),
        balanceAfter: settings.startingBalance,
        reference: `admin-reset:${actorUserId}:${Date.now()}`,
        note: clean ? `Account reset by admin: ${clean}` : "Account reset by admin",
      });
    }
    await tx.delete(blackjackHands).where(eq(blackjackHands.userId, targetUserId));
    if (target.email) {
      await tx.delete(authLoginControls).where(eq(authLoginControls.identifier, target.email));
    }
    await tx.update(users).set({ status: "active" }).where(eq(users.id, targetUserId));
    await tx.insert(adminAuditLog).values({
      actorUserId,
      targetUserId,
      action: "ACCOUNT_RESET",
      amountPoints: delta,
      balanceAfter: settings.startingBalance,
      note: clean,
    });
    return { userId: targetUserId, balanceAfter: settings.startingBalance, deltaPoints: delta };
  });
}
