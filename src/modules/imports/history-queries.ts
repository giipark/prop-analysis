import { and, desc, eq, inArray, type SQL } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@/modules/database/schema";
import { importFiles, imports, propAccounts, propFirms } from "@/modules/database/schema";

type Database = NodePgDatabase<typeof schema>;
type ImportStatus = typeof imports.$inferSelect.status;

export type ImportHistoryFilter = {
  firmIds?: string[];
  accountIds?: string[];
  statuses?: ImportStatus[];
};

async function defaultDatabase(): Promise<Database> {
  return (await import("@/modules/database/client")).getDb();
}

export async function listImports(filter: ImportHistoryFilter = {}, database?: Database) {
  const db = database ?? await defaultDatabase();
  const conditions: SQL[] = [];
  if (filter.firmIds?.length) conditions.push(inArray(imports.propFirmId, filter.firmIds));
  if (filter.accountIds?.length) conditions.push(inArray(imports.propAccountId, filter.accountIds));
  if (filter.statuses?.length) conditions.push(inArray(imports.status, filter.statuses));
  return db.select({
    id: imports.id,
    status: imports.status,
    firmId: propFirms.id,
    firmName: propFirms.displayName,
    accountId: propAccounts.id,
    accountLabel: propAccounts.sourceLabel,
    accountAlias: propAccounts.alias,
    authoritativeFrom: imports.authoritativeFrom,
    authoritativeTo: imports.authoritativeTo,
    performanceRowCount: imports.performanceRowCount,
    fillRowCount: imports.fillRowCount,
    resultCounts: imports.resultCounts,
    grossPnl: imports.grossPnl,
    totalCommission: imports.totalCommission,
    netPnl: imports.netPnl,
    failureCode: imports.failureCode,
    duplicateOfImportId: imports.duplicateOfImportId,
    createdAt: imports.createdAt,
    completedAt: imports.completedAt,
  }).from(imports)
    .innerJoin(propFirms, eq(propFirms.id, imports.propFirmId))
    .leftJoin(propAccounts, eq(propAccounts.id, imports.propAccountId))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(imports.createdAt));
}

export async function getImportDetail(importId: string, database?: Database) {
  const db = database ?? await defaultDatabase();
  const [detail] = await db.select({
    id: imports.id,
    status: imports.status,
    firmId: propFirms.id,
    firmName: propFirms.displayName,
    accountId: propAccounts.id,
    accountLabel: propAccounts.sourceLabel,
    accountAlias: propAccounts.alias,
    authoritativeFrom: imports.authoritativeFrom,
    authoritativeTo: imports.authoritativeTo,
    performanceFileHash: imports.performanceFileHash,
    fillsFileHash: imports.fillsFileHash,
    performanceRowCount: imports.performanceRowCount,
    fillRowCount: imports.fillRowCount,
    resultCounts: imports.resultCounts,
    warnings: imports.warnings,
    grossPnl: imports.grossPnl,
    totalCommission: imports.totalCommission,
    netPnl: imports.netPnl,
    failureCode: imports.failureCode,
    correlationId: imports.correlationId,
    duplicateOfImportId: imports.duplicateOfImportId,
    createdAt: imports.createdAt,
    startedAt: imports.startedAt,
    completedAt: imports.completedAt,
  }).from(imports)
    .innerJoin(propFirms, eq(propFirms.id, imports.propFirmId))
    .leftJoin(propAccounts, eq(propAccounts.id, imports.propAccountId))
    .where(eq(imports.id, importId)).limit(1);
  if (!detail) return null;
  const files = await db.select({
    kind: importFiles.kind,
    sourceDisplayName: importFiles.sourceDisplayName,
    byteSize: importFiles.byteSize,
    sha256: importFiles.sha256,
    createdAt: importFiles.createdAt,
  }).from(importFiles).where(eq(importFiles.importId, importId));
  return { ...detail, files };
}
