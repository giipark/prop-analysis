import { sql } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { serverEnv } from "./env";

type DatabaseGlobals = {
  propAnalysisPool?: Pool;
  propAnalysisDb?: NodePgDatabase;
};

const databaseGlobals = globalThis as typeof globalThis & DatabaseGlobals;

export function getDb(): NodePgDatabase {
  if (!databaseGlobals.propAnalysisPool) {
    databaseGlobals.propAnalysisPool = new Pool({
      connectionString: serverEnv.DATABASE_URL,
      max: 10,
    });
  }

  if (!databaseGlobals.propAnalysisDb) {
    databaseGlobals.propAnalysisDb = drizzle(databaseGlobals.propAnalysisPool);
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
