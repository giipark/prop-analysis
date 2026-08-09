import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq } from "drizzle-orm";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getDestructiveTestDatabaseUrl } from "@/test/database-safety";
import * as schema from "@/modules/database/schema";
import { fills, importFiles, imports, performanceRecords, propAccounts, propFirms } from "@/modules/database/schema";
import { seedPropFirms } from "@/modules/database/seed-prop-firms";
import { makeParsedPair } from "@/test/factories/imports";
import { validateImportPair } from "./validate-pair";
import { csvFixture } from "@/test/factories/tradovate";
import { LocalPrivateObjectStore } from "./storage/local-store";

const pool = new Pool({ connectionString: getDestructiveTestDatabaseUrl(), max: 2 });
export const syncTestDb = drizzle(pool, { schema });

export const accountId = "20000000-0000-4000-8000-000000000001";
export const firstImportId = "20000000-0000-4000-8000-000000000002";
export const secondImportId = "20000000-0000-4000-8000-000000000003";

export async function resetSyncTestData() {
  await pool.query(`
    TRUNCATE TABLE
      performance_fill_links, performance_records, fills, import_files, imports,
      filter_presets, prop_accounts, prop_firms
    RESTART IDENTITY CASCADE
  `);
  await seedPropFirms(syncTestDb);
  const [firm] = await syncTestDb.select({ id: propFirms.id }).from(propFirms).where(eq(propFirms.code, "APEX"));
  await syncTestDb.insert(propAccounts).values({
    id: accountId,
    propFirmId: firm.id,
    externalAccountId: "account-1",
    sourceLabel: "PA-TEST-1",
  });
  await syncTestDb.insert(imports).values([
    { id: firstImportId, propFirmId: firm.id, propAccountId: accountId, status: "PREVIEWED", correlationId: "sync-first", previewExpiresAt: new Date("2026-08-11T00:00:00.000Z") },
    { id: secondImportId, propFirmId: firm.id, propAccountId: accountId, status: "PREVIEWED", correlationId: "sync-second", previewExpiresAt: new Date("2026-08-11T00:00:00.000Z") },
  ]);
}

export async function stageConfirmableImport(importId: string) {
  const directory = await mkdtemp(join(tmpdir(), "prop-confirm-"));
  const store = new LocalPrivateObjectStore(directory);
  const performance = await store.put({
    kind: "PERFORMANCE",
    name: "Performance.csv",
    stream: csvFixture("performance-small.csv").stream(),
  });
  const fillsFile = await store.put({
    kind: "FILLS",
    name: "Fills.csv",
    stream: csvFixture("fills-small.csv").stream(),
  });
  await syncTestDb.update(imports).set({
    status: "PREVIEWED",
    performanceFileHash: performance.sha256,
    fillsFileHash: fillsFile.sha256,
    previewExpiresAt: new Date("2026-08-11T00:00:00.000Z"),
    completedAt: null,
    failureCode: null,
  }).where(eq(imports.id, importId));
  await syncTestDb.insert(importFiles).values([
    { importId, kind: "PERFORMANCE", objectKey: performance.key, sourceDisplayName: "Performance.csv", byteSize: performance.byteSize, sha256: performance.sha256 },
    { importId, kind: "FILLS", objectKey: fillsFile.key, sourceDisplayName: "Fills.csv", byteSize: fillsFile.byteSize, sha256: fillsFile.sha256 },
  ]);
  return { directory, store };
}

export function validatedPair() {
  const result = validateImportPair(makeParsedPair());
  if (!result.accepted) throw new Error("Test pair must be valid.");
  return result;
}

export async function seedOutsideRangeFill() {
  await syncTestDb.insert(fills).values({
    propAccountId: accountId,
    fillId: "outside-fill",
    timestampUtc: new Date("2026-08-03T00:00:00.000Z"),
    sourceTradeDate: "2026-08-03",
    action: "BUY",
    quantity: "1.00000000",
    price: "1.00000000",
    contract: "MNQZ6",
    product: "MNQ",
    symbol: "MNQ",
    commission: "0.00000000",
    sourceRowNumber: 99,
    sourceHash: "outside-hash",
    firstImportId,
    latestImportId: firstImportId,
  });
}

export async function tradingSnapshot() {
  const fillRows = await syncTestDb.select({
    sourceId: fills.fillId,
    hash: fills.sourceHash,
    active: fills.isActive,
    latestImportId: fills.latestImportId,
  }).from(fills).orderBy(fills.fillId);
  const performanceRows = await syncTestDb.select({
    buyFillId: performanceRecords.buyFillId,
    sellFillId: performanceRecords.sellFillId,
    hash: performanceRecords.sourceHash,
    active: performanceRecords.isActive,
    grossPnl: performanceRecords.grossPnl,
  }).from(performanceRecords).orderBy(performanceRecords.buyFillId);
  return { fillRows, performanceRows };
}

export async function closeSyncTestDatabase() {
  await pool.end();
}
