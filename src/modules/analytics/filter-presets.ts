import { and, asc, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@/modules/database/schema";
import { filterPresets } from "@/modules/database/schema";
import { normalizePortfolioFilter } from "./filter";
import type { PortfolioFilter } from "./types";

type Database = NodePgDatabase<typeof schema>;
async function defaultDatabase(): Promise<Database> { return (await import("@/modules/database/client")).getDb(); }

export async function saveFilterPreset(userId: string, name: string, filter: PortfolioFilter, database?: Database) {
  const db = database ?? await defaultDatabase();
  const normalizedName = name.trim();
  if (!normalizedName || normalizedName.length > 80) throw new Error("Preset name is invalid.");
  const normalized = normalizePortfolioFilter(filter);
  const [saved] = await db.insert(filterPresets).values({
    userId,
    name: normalizedName,
    filter: { ...normalized },
  }).onConflictDoUpdate({
    target: [filterPresets.userId, filterPresets.name],
    set: { filter: { ...normalized }, updatedAt: new Date() },
  }).returning();
  return { ...saved, filter: normalizePortfolioFilter(saved.filter as PortfolioFilter) };
}

export async function listFilterPresets(userId: string, database?: Database) {
  const db = database ?? await defaultDatabase();
  const rows = await db.select().from(filterPresets).where(eq(filterPresets.userId, userId)).orderBy(asc(filterPresets.name));
  return rows.map((row) => ({ ...row, filter: normalizePortfolioFilter(row.filter as PortfolioFilter) }));
}

export async function deleteFilterPreset(userId: string, presetId: string, database?: Database) {
  const db = database ?? await defaultDatabase();
  return db.delete(filterPresets).where(and(eq(filterPresets.id, presetId), eq(filterPresets.userId, userId))).returning();
}
