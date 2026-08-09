import { index, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { propFirms } from "./prop-firms";

export const propAccountStatus = pgEnum("prop_account_status", ["ACTIVE", "CLOSED"]);

export const propAccounts = pgTable("prop_accounts", {
  id: uuid("id").defaultRandom().primaryKey(),
  propFirmId: uuid("prop_firm_id").notNull().references(() => propFirms.id),
  externalAccountId: text("external_account_id").notNull(),
  sourceLabel: text("source_label").notNull(),
  alias: text("alias"),
  status: propAccountStatus("status").default("ACTIVE").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("prop_accounts_firm_external_uidx").on(table.propFirmId, table.externalAccountId),
  index("prop_accounts_status_idx").on(table.status),
]);

export type PropAccount = typeof propAccounts.$inferSelect;
