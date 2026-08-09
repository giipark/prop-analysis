import { sql } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { serverEnv } from "./env";
import * as schema from "./schema";

type DatabaseGlobals = {
  propAnalysisPool?: Pool;
  propAnalysisDb?: NodePgDatabase<typeof schema>;
};

const databaseGlobals = globalThis as typeof globalThis & DatabaseGlobals;

export function getDb(): NodePgDatabase<typeof schema> {
  if (!databaseGlobals.propAnalysisPool) {
    databaseGlobals.propAnalysisPool = new Pool({
      connectionString: serverEnv.DATABASE_URL,
      max: 10,
    });
  }

  if (!databaseGlobals.propAnalysisDb) {
    databaseGlobals.propAnalysisDb = drizzle(databaseGlobals.propAnalysisPool, { schema });
  }

  return databaseGlobals.propAnalysisDb;
}

export async function checkDatabase(): Promise<boolean> {
  try {
    await getDb().execute(sql`select 1`);
    return true;
  } catch {
    return false;
  }
}

export async function closeDatabase(): Promise<void> {
  if (databaseGlobals.propAnalysisPool) await databaseGlobals.propAnalysisPool.end();
  delete databaseGlobals.propAnalysisPool;
  delete databaseGlobals.propAnalysisDb;
}
