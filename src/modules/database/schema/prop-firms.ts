import { timestamp, text, uuid, pgTable } from "drizzle-orm/pg-core";

export const propFirms = pgTable("prop_firms", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  displayName: text("display_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type PropFirm = typeof propFirms.$inferSelect;
