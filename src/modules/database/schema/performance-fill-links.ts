import { index, numeric, pgEnum, pgTable, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { fills } from "./fills";
import { imports } from "./imports";
import { performanceRecords } from "./performance-records";

export const performanceFillRole = pgEnum("performance_fill_role", ["BUY", "SELL"]);

export const performanceFillLinks = pgTable("performance_fill_links", {
  id: uuid("id").defaultRandom().primaryKey(),
  performanceRecordId: uuid("performance_record_id").notNull().references(() => performanceRecords.id, { onDelete: "cascade" }),
  fillId: uuid("fill_id").notNull().references(() => fills.id),
  role: performanceFillRole("role").notNull(),
  matchedQuantity: numeric("matched_quantity", { precision: 24, scale: 8 }).notNull(),
  allocatedCommission: numeric("allocated_commission", { precision: 24, scale: 8 }).notNull(),
  importId: uuid("import_id").notNull().references(() => imports.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("performance_fill_links_source_uidx").on(table.performanceRecordId, table.fillId, table.role),
  index("performance_fill_links_fill_idx").on(table.fillId),
  index("performance_fill_links_import_idx").on(table.importId),
]);

export type PerformanceFillLink = typeof performanceFillLinks.$inferSelect;
