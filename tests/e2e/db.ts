import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "../../src/modules/database/schema";
import { seedPropFirms } from "../../src/modules/database/seed-prop-firms";
import { getDestructiveTestDatabaseUrl } from "../../src/test/database-safety";

export async function resetE2eDomain() {
  const pool = new Pool({ connectionString: getDestructiveTestDatabaseUrl() });
  try {
    await pool.query(`
      TRUNCATE TABLE performance_fill_links, performance_records, fills, import_files, imports,
        filter_presets, prop_accounts, prop_firms RESTART IDENTITY CASCADE
    `);
    await seedPropFirms(drizzle(pool, { schema }));
  } finally {
    await pool.end();
  }
}
