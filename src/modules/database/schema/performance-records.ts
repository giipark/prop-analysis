import { bigint, boolean, date, index, integer, numeric, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { imports } from "./imports";
import { propAccounts } from "./prop-accounts";

export const tradeDirection = pgEnum("trade_direction", ["LONG", "SHORT"]);

export const performanceRecords = pgTable("performance_records", {
  id: uuid("id").defaultRandom().primaryKey(),
  propAccountId: uuid("prop_account_id").notNull().references(() => propAccounts.id),
  buyFillId: text("buy_fill_id").notNull(),
  sellFillId: text("sell_fill_id").notNull(),
  symbol: text("symbol").notNull(),
  priceFormat: text("price_format"),
  priceFormatType: text("price_format_type"),
  tickSize: numeric("tick_size", { precision: 24, scale: 8 }),
  quantity: numeric("quantity", { precision: 24, scale: 8 }).notNull(),
  buyPrice: numeric("buy_price", { precision: 24, scale: 8 }).notNull(),
  sellPrice: numeric("sell_price", { precision: 24, scale: 8 }).notNull(),
  grossPnl: numeric("gross_pnl", { precision: 24, scale: 8 }).notNull(),
  boughtAtUtc: timestamp("bought_at_utc", { withTimezone: true }).notNull(),
  soldAtUtc: timestamp("sold_at_utc", { withTimezone: true }).notNull(),
  entryAtUtc: timestamp("entry_at_utc", { withTimezone: true }).notNull(),
  exitAtUtc: timestamp("exit_at_utc", { withTimezone: true }).notNull(),
  sourceTradeDate: date("source_trade_date").notNull(),
  direction: tradeDirection("direction").notNull(),
  durationMs: bigint("duration_ms", { mode: "number" }),
  sourceRowNumber: integer("source_row_number").notNull(),
  sourceHash: text("source_hash").notNull(),
  firstImportId: uuid("first_import_id").notNull().references(() => imports.id),
  latestImportId: uuid("latest_import_id").notNull().references(() => imports.id),
  supersededByImportId: uuid("superseded_by_import_id").references(() => imports.id),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("performance_records_account_source_uidx").on(table.propAccountId, table.buyFillId, table.sellFillId),
  index("performance_records_active_account_date_idx").on(table.isActive, table.propAccountId, table.sourceTradeDate),
  index("performance_records_active_account_exit_idx").on(table.isActive, table.propAccountId, table.exitAtUtc),
  index("performance_records_symbol_idx").on(table.symbol),
  index("performance_records_direction_idx").on(table.direction),
  index("performance_records_latest_import_idx").on(table.latestImportId),
]);

export type PerformanceRecord = typeof performanceRecords.$inferSelect;
