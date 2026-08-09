import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { propFirms } from "./schema/prop-firms";

const approvedFirms = [
  { code: "APEX", displayName: "APEX" },
  { code: "LIFEUP", displayName: "라이프업" },
  { code: "LUCID", displayName: "Lucid" },
  { code: "TRADEIFY", displayName: "Tradeify" },
  { code: "TPT", displayName: "TPT" },
  { code: "LEGENDS_TRADING", displayName: "Legends Trading" },
  { code: "TRADEDAY", displayName: "Tradeday" },
] as const;

export async function seedPropFirms<TSchema extends Record<string, unknown>>(
  db: NodePgDatabase<TSchema>,
) {
  await db.insert(propFirms).values([...approvedFirms]).onConflictDoUpdate({
    target: propFirms.code,
    set: { updatedAt: new Date() },
  });
}
