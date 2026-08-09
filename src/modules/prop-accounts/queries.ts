import { and, eq, inArray, sql, type SQL } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@/modules/database/schema";
import { performanceRecords, propAccounts, propFirms } from "@/modules/database/schema";

type Database = NodePgDatabase<typeof schema>;

export type AccountListFilter = {
  includeClosed?: boolean;
  firmIds?: string[];
};

async function defaultDatabase(): Promise<Database> {
  return (await import("@/modules/database/client")).getDb();
}

export async function listPropAccounts(filter: AccountListFilter = {}, database?: Database) {
  const db = database ?? await defaultDatabase();
  const conditions: SQL[] = [];
  if (!filter.includeClosed) conditions.push(eq(propAccounts.status, "ACTIVE"));
  if (filter.firmIds?.length) conditions.push(inArray(propAccounts.propFirmId, filter.firmIds));
  const where = conditions.length ? and(...conditions) : undefined;
  return db.select({
    id: propAccounts.id,
    propFirmId: propAccounts.propFirmId,
    firmCode: propFirms.code,
    firmName: propFirms.displayName,
    externalAccountId: propAccounts.externalAccountId,
    sourceLabel: propAccounts.sourceLabel,
    alias: propAccounts.alias,
    displayLabel: sql<string>`coalesce(${propAccounts.alias}, ${propAccounts.sourceLabel})`,
    status: propAccounts.status,
    performanceRecordCount: sql<number>`count(${performanceRecords.id})::int`,
    grossPnl: sql<string>`coalesce(sum(${performanceRecords.grossPnl}) filter (where ${performanceRecords.isActive} = true), 0)::text`,
    createdAt: propAccounts.createdAt,
    updatedAt: propAccounts.updatedAt,
  }).from(propAccounts)
    .innerJoin(propFirms, eq(propFirms.id, propAccounts.propFirmId))
    .leftJoin(performanceRecords, and(
      eq(performanceRecords.propAccountId, propAccounts.id),
      eq(performanceRecords.isActive, true),
    ))
    .where(where)
    .groupBy(propAccounts.id, propFirms.id)
    .orderBy(propFirms.displayName, propAccounts.sourceLabel);
}

export async function getPropAccount(accountId: string, database?: Database) {
  return (await listPropAccounts({ includeClosed: true }, database)).find((account) => account.id === accountId) ?? null;
}
