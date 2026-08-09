import { eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@/modules/database/schema";
import { imports, propAccounts } from "@/modules/database/schema";

type Database = NodePgDatabase<typeof schema>;

async function defaultDatabase(): Promise<Database> {
  return (await import("@/modules/database/client")).getDb();
}

export async function updateAccountAlias(accountId: string, alias: string | null, database?: Database) {
  const db = database ?? await defaultDatabase();
  const normalized = alias?.trim() || null;
  if (normalized && (normalized.length > 80 || /[\u0000-\u001f\u007f]/.test(normalized))) {
    throw new Error("Account alias is invalid.");
  }
  const [updated] = await db.update(propAccounts).set({ alias: normalized, updatedAt: new Date() })
    .where(eq(propAccounts.id, accountId)).returning();
  if (!updated) throw new Error("Account not found.");
  return updated;
}

export async function setAccountStatus(
  accountId: string,
  status: "ACTIVE" | "CLOSED",
  database?: Database,
) {
  const db = database ?? await defaultDatabase();
  const [updated] = await db.update(propAccounts).set({ status, updatedAt: new Date() })
    .where(eq(propAccounts.id, accountId)).returning();
  if (!updated) throw new Error("Account not found.");
  return updated;
}

export async function resolveMappingConflict(input: {
  importId: string;
  targetFirmId: string;
  targetAccountId: string;
  administratorUserId: string;
}, database?: Database) {
  const db = database ?? await defaultDatabase();
  return db.transaction(async (tx) => {
    const [account] = await tx.select().from(propAccounts).where(eq(propAccounts.id, input.targetAccountId)).limit(1);
    const [audit] = await tx.select().from(imports).where(eq(imports.id, input.importId)).limit(1);
    if (!account || account.propFirmId !== input.targetFirmId || !audit) {
      throw new Error("The explicit firm/account mapping is invalid.");
    }
    const warnings = Array.isArray(audit.warnings) ? audit.warnings : [];
    const mappingAudit = {
      code: "MAPPING_CONFLICT_RESOLVED",
      administratorUserId: input.administratorUserId,
      resolvedAt: new Date().toISOString(),
      targetFirmId: input.targetFirmId,
      targetAccountId: input.targetAccountId,
    };
    const [updated] = await tx.update(imports).set({
      propFirmId: input.targetFirmId,
      propAccountId: input.targetAccountId,
      warnings: [...warnings, mappingAudit],
      status: "PREVIEWED",
      failureCode: null,
      updatedAt: new Date(),
    }).where(eq(imports.id, input.importId)).returning();
    return updated;
  });
}
