import { Pool } from "pg";
import Decimal from "decimal.js";
import { drizzle } from "drizzle-orm/node-postgres";
import { getDestructiveTestDatabaseUrl } from "@/test/database-safety";
import * as schema from "@/modules/database/schema";
import {
  fills, imports, performanceFillLinks, performanceRecords, propAccounts, propFirms, user,
} from "@/modules/database/schema";
import { seedPropFirms } from "@/modules/database/seed-prop-firms";
import type { PortfolioFilter } from "./types";

const pool = new Pool({ connectionString: getDestructiveTestDatabaseUrl(), max: 2 });
export const analyticsTestDb = drizzle(pool, { schema });
export const analyticsUserId = "analytics-admin";
export const apexAccountId = "40000000-0000-4000-8000-000000000001";
export const lucidAccountId = "40000000-0000-4000-8000-000000000002";

type RecordSeed = {
  index: number;
  accountId: string;
  firmId: string;
  symbol: string;
  direction: "LONG" | "SHORT";
  quantity: string;
  gross: string;
  commission: string;
  exit: Date;
};

export async function resetAnalyticsFixtures() {
  await pool.query(`
    TRUNCATE TABLE performance_fill_links, performance_records, fills, import_files, imports,
      filter_presets, prop_accounts, prop_firms, "session", "account", verification, "user"
    RESTART IDENTITY CASCADE
  `);
  await seedPropFirms(analyticsTestDb);
  await analyticsTestDb.insert(user).values({
    id: analyticsUserId, name: "Analytics Admin", email: "analytics@example.test", role: "admin",
  });
  const firms = await analyticsTestDb.select({ id: propFirms.id, code: propFirms.code }).from(propFirms);
  const apexFirmId = firms.find((firm) => firm.code === "APEX")!.id;
  const lucidFirmId = firms.find((firm) => firm.code === "LUCID")!.id;
  await analyticsTestDb.insert(propAccounts).values([
    { id: apexAccountId, propFirmId: apexFirmId, externalAccountId: "APEX-1", sourceLabel: "Apex One" },
    { id: lucidAccountId, propFirmId: lucidFirmId, externalAccountId: "LUCID-1", sourceLabel: "Lucid One" },
  ]);
  const importIds = [
    "40000000-0000-4000-8000-000000000011",
    "40000000-0000-4000-8000-000000000012",
  ];
  await analyticsTestDb.insert(imports).values([
    { id: importIds[0], propFirmId: apexFirmId, propAccountId: apexAccountId, status: "SUCCEEDED", correlationId: "analytics-apex" },
    { id: importIds[1], propFirmId: lucidFirmId, propAccountId: lucidAccountId, status: "SUCCEEDED", correlationId: "analytics-lucid" },
  ]);
  const seeds: RecordSeed[] = [
    { index: 1, accountId: apexAccountId, firmId: apexFirmId, symbol: "MNQ", direction: "LONG", quantity: "1", gross: "100", commission: "10", exit: new Date("2026-08-01T01:00:00.000Z") },
    { index: 2, accountId: apexAccountId, firmId: apexFirmId, symbol: "NQ", direction: "SHORT", quantity: "2", gross: "-50", commission: "5", exit: new Date("2026-08-01T02:00:00.000Z") },
    { index: 3, accountId: lucidAccountId, firmId: lucidFirmId, symbol: "MNQ", direction: "LONG", quantity: "1", gross: "0", commission: "2", exit: new Date("2026-08-02T01:00:00.000Z") },
  ];
  for (const seed of seeds) {
    const importId = seed.accountId === apexAccountId ? importIds[0] : importIds[1];
    const buyDbId = `40000000-0000-4000-8000-${String(seed.index * 2).padStart(12, "0")}`;
    const sellDbId = `40000000-0000-4000-8000-${String(seed.index * 2 + 1).padStart(12, "0")}`;
    const performanceId = `40000000-0000-4000-8001-${String(seed.index).padStart(12, "0")}`;
    const halfCommission = new Decimal(seed.commission).div(2).toFixed(8);
    await analyticsTestDb.insert(fills).values([
      {
        id: buyDbId, propAccountId: seed.accountId, fillId: `buy-${seed.index}`, timestampUtc: new Date(seed.exit.getTime() - 60_000),
        sourceTradeDate: seed.exit.toISOString().slice(0, 10), action: "BUY", quantity: seed.quantity, price: "100", contract: seed.symbol,
        product: seed.symbol, symbol: seed.symbol, commission: halfCommission, sourceRowNumber: seed.index * 2,
        sourceHash: `buy-hash-${seed.index}`, firstImportId: importId, latestImportId: importId,
      },
      {
        id: sellDbId, propAccountId: seed.accountId, fillId: `sell-${seed.index}`, timestampUtc: seed.exit,
        sourceTradeDate: seed.exit.toISOString().slice(0, 10), action: "SELL", quantity: seed.quantity, price: "110", contract: seed.symbol,
        product: seed.symbol, symbol: seed.symbol, commission: halfCommission, sourceRowNumber: seed.index * 2 + 1,
        sourceHash: `sell-hash-${seed.index}`, firstImportId: importId, latestImportId: importId,
      },
    ]);
    const entry = new Date(seed.exit.getTime() - seed.index * 60_000);
    await analyticsTestDb.insert(performanceRecords).values({
      id: performanceId, propAccountId: seed.accountId, buyFillId: `buy-${seed.index}`, sellFillId: `sell-${seed.index}`,
      symbol: seed.symbol, quantity: seed.quantity, buyPrice: "100", sellPrice: "110", grossPnl: seed.gross,
      boughtAtUtc: seed.direction === "LONG" ? entry : seed.exit,
      soldAtUtc: seed.direction === "LONG" ? seed.exit : entry,
      entryAtUtc: entry, exitAtUtc: seed.exit, sourceTradeDate: seed.exit.toISOString().slice(0, 10), direction: seed.direction,
      durationMs: seed.index * 60_000, sourceRowNumber: seed.index + 1, sourceHash: `performance-hash-${seed.index}`,
      firstImportId: importId, latestImportId: importId,
    });
    await analyticsTestDb.insert(performanceFillLinks).values([
      { performanceRecordId: performanceId, fillId: buyDbId, role: "BUY", matchedQuantity: seed.quantity, allocatedCommission: halfCommission, importId },
      { performanceRecordId: performanceId, fillId: sellDbId, role: "SELL", matchedQuantity: seed.quantity, allocatedCommission: halfCommission, importId },
    ]);
  }
  return { apexFirmId, lucidFirmId };
}

export const analyticsFilter: PortfolioFilter = {
  from: "2026-08-01", to: "2026-08-31", timeZone: "Asia/Seoul",
  propFirmIds: [], accountIds: [], symbols: [], directions: [], outcomes: [],
  minQuantity: null, maxQuantity: null, pnlMode: "NET",
};

export async function closeAnalyticsTestDatabase() { await pool.end(); }
