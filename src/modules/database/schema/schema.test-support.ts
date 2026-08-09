import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { getDestructiveTestDatabaseUrl } from "@/test/database-safety";
import { fills } from "./fills";
import * as schema from "./index";

const pool = new Pool({ connectionString: getDestructiveTestDatabaseUrl(), max: 2 });

export const db = drizzle(pool, { schema });

export const sampleFill = {
  id: "10000000-0000-4000-8000-000000000004",
  propAccountId: "10000000-0000-4000-8000-000000000002",
  fillId: "fill-duplicate-contract",
  orderId: "order-1",
  contractId: "contract-1",
  timestampUtc: new Date("2026-08-01T00:04:46.000Z"),
  sourceTradeDate: "2026-08-01",
  action: "BUY" as const,
  quantity: "1.00000000",
  price: "20000.00000000",
  contract: "MNQZ6",
  product: "MNQ",
  symbol: "MNQ",
  commission: "1.14000000",
  sourceRowNumber: 2,
  sourceHash: "fill-source-hash",
  firstImportId: "10000000-0000-4000-8000-000000000003",
  latestImportId: "10000000-0000-4000-8000-000000000003",
  isActive: true,
};

export async function insertFill(database = db, value = sampleFill) {
  return database.insert(fills).values(value).returning();
}

export async function resetSchemaTestData() {
  await pool.query(`
    TRUNCATE TABLE
      performance_fill_links,
      performance_records,
      fills,
      import_files,
      imports,
      filter_presets,
      prop_accounts,
      prop_firms
    RESTART IDENTITY CASCADE
  `);
}

export async function closeSchemaTestDatabase() {
  await pool.end();
}
