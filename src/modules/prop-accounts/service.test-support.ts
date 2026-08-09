import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq } from "drizzle-orm";
import { getDestructiveTestDatabaseUrl } from "@/test/database-safety";
import * as schema from "@/modules/database/schema";
import { imports, performanceRecords, propAccounts, propFirms } from "@/modules/database/schema";
import { seedPropFirms } from "@/modules/database/seed-prop-firms";

const pool = new Pool({ connectionString: getDestructiveTestDatabaseUrl(), max: 2 });
export const accountTestDb = drizzle(pool, { schema });
export const accountFixtureId = "30000000-0000-4000-8000-000000000001";
export const importFixtureId = "30000000-0000-4000-8000-000000000002";

export async function resetAccountFixtures() {
  await pool.query(`
    TRUNCATE TABLE performance_fill_links, performance_records, fills, import_files, imports,
      filter_presets, prop_accounts, prop_firms RESTART IDENTITY CASCADE
  `);
  await seedPropFirms(accountTestDb);
  const [firm] = await accountTestDb.select({ id: propFirms.id }).from(propFirms).where(eq(propFirms.code, "APEX"));
  await accountTestDb.insert(propAccounts).values({
    id: accountFixtureId,
    propFirmId: firm.id,
    externalAccountId: "PA-ACCOUNT-1",
    sourceLabel: "Source Account",
  });
  await accountTestDb.insert(imports).values({
    id: importFixtureId,
    propFirmId: firm.id,
    propAccountId: accountFixtureId,
    status: "SUCCEEDED",
    authoritativeFrom: "2026-08-01",
    authoritativeTo: "2026-08-31",
    performanceRowCount: 1,
    fillRowCount: 2,
    resultCounts: { inserted: 3, updated: 0 },
    warnings: [{ code: "MISSING_OPTIONAL_DURATION" }],
    grossPnl: "20.00000000",
    totalCommission: "2.00000000",
    netPnl: "18.00000000",
    correlationId: "account-history-fixture",
  });
  await accountTestDb.insert(performanceRecords).values({
    propAccountId: accountFixtureId,
    buyFillId: "buy-1",
    sellFillId: "sell-1",
    symbol: "MNQ",
    quantity: "1.00000000",
    buyPrice: "100.00000000",
    sellPrice: "110.00000000",
    grossPnl: "20.00000000",
    boughtAtUtc: new Date("2026-08-01T00:00:00.000Z"),
    soldAtUtc: new Date("2026-08-01T00:01:00.000Z"),
    entryAtUtc: new Date("2026-08-01T00:00:00.000Z"),
    exitAtUtc: new Date("2026-08-01T00:01:00.000Z"),
    sourceTradeDate: "2026-08-01",
    direction: "LONG",
    sourceRowNumber: 2,
    sourceHash: "account-record-hash",
    firstImportId: importFixtureId,
    latestImportId: importFixtureId,
  });
}

export async function countPerformanceRecords(accountId: string) {
  return accountTestDb.$count(performanceRecords, eq(performanceRecords.propAccountId, accountId));
}

export async function closeAccountTestDatabase() {
  await pool.end();
}
