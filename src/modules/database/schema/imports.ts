import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { bigint, date, index, integer, jsonb, numeric, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { propAccounts } from "./prop-accounts";
import { propFirms } from "./prop-firms";

export const importStatus = pgEnum("import_status", [
  "PREVIEWED",
  "PROCESSING",
  "SUCCEEDED",
  "FAILED",
  "DUPLICATE",
  "EXPIRED",
]);

export const importFileKind = pgEnum("import_file_kind", ["PERFORMANCE", "FILLS"]);

export const imports = pgTable("imports", {
  id: uuid("id").defaultRandom().primaryKey(),
  propFirmId: uuid("prop_firm_id").notNull().references(() => propFirms.id),
  propAccountId: uuid("prop_account_id").references(() => propAccounts.id),
  status: importStatus("status").default("PREVIEWED").notNull(),
  authoritativeFrom: date("authoritative_from"),
  authoritativeTo: date("authoritative_to"),
  performanceFileHash: text("performance_file_hash"),
  fillsFileHash: text("fills_file_hash"),
  performanceRowCount: integer("performance_row_count"),
  fillRowCount: integer("fill_row_count"),
  resultCounts: jsonb("result_counts").$type<Record<string, number>>(),
  warnings: jsonb("warnings").$type<Array<Record<string, unknown>>>(),
  grossPnl: numeric("gross_pnl", { precision: 24, scale: 8 }),
  totalCommission: numeric("total_commission", { precision: 24, scale: 8 }),
  netPnl: numeric("net_pnl", { precision: 24, scale: 8 }),
  failureCode: text("failure_code"),
  correlationId: text("correlation_id").notNull(),
  duplicateOfImportId: uuid("duplicate_of_import_id").references((): AnyPgColumn => imports.id),
  createdByUserId: text("created_by_user_id").references(() => user.id),
  previewExpiresAt: timestamp("preview_expires_at", { withTimezone: true }),
  startedAt: timestamp("started_at", { withTimezone: true }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("imports_correlation_uidx").on(table.correlationId),
  index("imports_account_created_idx").on(table.propAccountId, table.createdAt),
  index("imports_status_idx").on(table.status),
  index("imports_duplicate_hash_idx").on(table.propAccountId, table.performanceFileHash, table.fillsFileHash),
]);

export const importFiles = pgTable("import_files", {
  id: uuid("id").defaultRandom().primaryKey(),
  importId: uuid("import_id").notNull().references(() => imports.id, { onDelete: "cascade" }),
  kind: importFileKind("kind").notNull(),
  objectKey: text("object_key").notNull().unique(),
  sourceDisplayName: text("source_display_name").notNull(),
  byteSize: bigint("byte_size", { mode: "number" }).notNull(),
  sha256: text("sha256").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("import_files_import_kind_uidx").on(table.importId, table.kind),
  index("import_files_hash_idx").on(table.sha256),
]);

export type Import = typeof imports.$inferSelect;
export type ImportFile = typeof importFiles.$inferSelect;
