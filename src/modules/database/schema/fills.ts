import { boolean, date, index, integer, numeric, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { imports } from "./imports";
import { propAccounts } from "./prop-accounts";

export const fillAction = pgEnum("fill_action", ["BUY", "SELL"]);

export const fills = pgTable("fills", {
  id: uuid("id").defaultRandom().primaryKey(),
  propAccountId: uuid("prop_account_id").notNull().references(() => propAccounts.id),
  fillId: text("fill_id").notNull(),
  orderId: text("order_id"),
  contractId: text("contract_id"),
  timestampUtc: timestamp("timestamp_utc", { withTimezone: true }).notNull(),
  sourceTradeDate: date("source_trade_date").notNull(),
  action: fillAction("action").notNull(),
  quantity: numeric("quantity", { precision: 24, scale: 8 }).notNull(),
  price: numeric("price", { precision: 24, scale: 8 }).notNull(),
  contract: text("contract").notNull(),
  product: text("product").notNull(),
  symbol: text("symbol").notNull(),
  commission: numeric("commission", { precision: 24, scale: 8 }).notNull(),
  sourceRowNumber: integer("source_row_number").notNull(),
  sourceHash: text("source_hash").notNull(),
  firstImportId: uuid("first_import_id").notNull().references(() => imports.id),
  latestImportId: uuid("latest_import_id").notNull().references(() => imports.id),
  supersededByImportId: uuid("superseded_by_import_id").references(() => imports.id),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("fills_account_source_uidx").on(table.propAccountId, table.fillId),
  index("fills_active_account_date_idx").on(table.isActive, table.propAccountId, table.sourceTradeDate),
  index("fills_account_timestamp_idx").on(table.propAccountId, table.timestampUtc),
  index("fills_symbol_idx").on(table.symbol),
  index("fills_latest_import_idx").on(table.latestImportId),
]);

export type Fill = typeof fills.$inferSelect;
