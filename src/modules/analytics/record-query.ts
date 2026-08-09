import Decimal from "decimal.js";
import { and, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@/modules/database/schema";
import { fills, performanceFillLinks, performanceRecords, propAccounts, propFirms } from "@/modules/database/schema";
import { formatInTimeZone } from "date-fns-tz";
import { getAnalyticsRecords } from "./queries";
import type { PortfolioFilter } from "./types";

type Database = NodePgDatabase<typeof schema>;
async function defaultDatabase(): Promise<Database> { return (await import("@/modules/database/client")).getDb(); }

export type RecordSort = { field: "EXIT" | "PNL"; direction: "ASC" | "DESC" };
export const sortByExitDesc: RecordSort = { field: "EXIT", direction: "DESC" };
export type RecordCursorPage = { cursor: string | null; limit: number; search?: string | null };

export type PerformanceRecordDto = {
  id: string;
  exitDate: string;
  symbol: string;
  direction: "LONG" | "SHORT";
  quantity: string;
  buyPrice: string;
  sellPrice: string;
  grossPnl: string;
  commission: string;
  netPnl: string;
  selectedPnl: string;
  enteredAt: string;
  exitedAt: string;
  durationMs: number | null;
  firmName: string;
  accountLabel: string;
};

type Cursor = { value: string; id: string };
const encodeCursor = (cursor: Cursor) => Buffer.from(JSON.stringify(cursor)).toString("base64url");
function decodeCursor(cursor: string): Cursor {
  try {
    const value = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as Cursor;
    if (!value.id || !value.value) throw new Error();
    return value;
  } catch { throw new Error("Invalid record cursor."); }
}

function sortValue(record: PerformanceRecordDto, sort: RecordSort): string {
  return sort.field === "EXIT" ? record.exitedAt : record.selectedPnl;
}

function compare(a: PerformanceRecordDto, b: PerformanceRecordDto, sort: RecordSort): number {
  const primary = sort.field === "EXIT"
    ? a.exitedAt.localeCompare(b.exitedAt)
    : new Decimal(a.selectedPnl).comparedTo(b.selectedPnl);
  const directed = sort.direction === "ASC" ? primary : -primary;
  return directed || (sort.direction === "ASC" ? a.id.localeCompare(b.id) : b.id.localeCompare(a.id));
}

export async function listPerformanceRecords(
  filter: PortfolioFilter,
  page: RecordCursorPage,
  sort: RecordSort = sortByExitDesc,
  database?: Database,
) {
  if (!Number.isInteger(page.limit) || page.limit < 1 || page.limit > 250_001) throw new Error("Invalid page limit.");
  const records = (await getAnalyticsRecords(filter, database)).map((record): PerformanceRecordDto => ({
    id: record.id,
    exitDate: formatInTimeZone(record.exitedAt, filter.timeZone, "yyyy-MM-dd"),
    symbol: record.symbol,
    direction: record.direction,
    quantity: record.quantity,
    buyPrice: record.buyPrice,
    sellPrice: record.sellPrice,
    grossPnl: record.grossPnl,
    commission: record.commission,
    netPnl: record.netPnl,
    selectedPnl: record.selectedPnl,
    enteredAt: record.enteredAt.toISOString(),
    exitedAt: record.exitedAt.toISOString(),
    durationMs: record.durationMs,
    firmName: record.firmName,
    accountLabel: record.accountLabel,
  })).filter((record) => {
    const search = page.search?.trim().toLocaleLowerCase();
    return !search || [record.symbol, record.firmName, record.accountLabel]
      .some((value) => value.toLocaleLowerCase().includes(search));
  }).sort((a, b) => compare(a, b, sort));

  let start = 0;
  if (page.cursor) {
    const cursor = decodeCursor(page.cursor);
    const index = records.findIndex((record) => record.id === cursor.id && sortValue(record, sort) === cursor.value);
    if (index < 0) throw new Error("Record cursor is no longer valid.");
    start = index + 1;
  }
  const items = records.slice(start, start + page.limit);
  const last = items.at(-1);
  const nextCursor = start + items.length < records.length && last
    ? encodeCursor({ value: sortValue(last, sort), id: last.id })
    : null;
  return { items, nextCursor, total: records.length };
}

export async function getPerformanceRecordDetail(recordId: string, options: { includeInactive?: boolean } = {}, database?: Database) {
  const db = database ?? await defaultDatabase();
  const conditions = [eq(performanceRecords.id, recordId)];
  if (!options.includeInactive) conditions.push(eq(performanceRecords.isActive, true));
  const [record] = await db.select({
    id: performanceRecords.id,
    buyFillId: performanceRecords.buyFillId,
    sellFillId: performanceRecords.sellFillId,
    symbol: performanceRecords.symbol,
    direction: performanceRecords.direction,
    quantity: performanceRecords.quantity,
    buyPrice: performanceRecords.buyPrice,
    sellPrice: performanceRecords.sellPrice,
    grossPnl: performanceRecords.grossPnl,
    enteredAt: performanceRecords.entryAtUtc,
    exitedAt: performanceRecords.exitAtUtc,
    durationMs: performanceRecords.durationMs,
    active: performanceRecords.isActive,
    sourceTradeDate: performanceRecords.sourceTradeDate,
    firmName: propFirms.displayName,
    accountLabel: propAccounts.sourceLabel,
    accountAlias: propAccounts.alias,
  }).from(performanceRecords)
    .innerJoin(propAccounts, eq(propAccounts.id, performanceRecords.propAccountId))
    .innerJoin(propFirms, eq(propFirms.id, propAccounts.propFirmId))
    .where(and(...conditions)).limit(1);
  if (!record) return null;
  const links = await db.select({
    role: performanceFillLinks.role,
    matchedQuantity: performanceFillLinks.matchedQuantity,
    allocatedCommission: performanceFillLinks.allocatedCommission,
    fillSourceId: fills.fillId,
    action: fills.action,
    timestampUtc: fills.timestampUtc,
    sourceTradeDate: fills.sourceTradeDate,
    quantity: fills.quantity,
    price: fills.price,
    commission: fills.commission,
    contract: fills.contract,
  }).from(performanceFillLinks)
    .innerJoin(fills, eq(fills.id, performanceFillLinks.fillId))
    .where(eq(performanceFillLinks.performanceRecordId, recordId));
  const commission = Decimal.sum(0, ...links.map((link) => link.allocatedCommission));
  return { ...record, commission: commission.toFixed(8), netPnl: new Decimal(record.grossPnl).minus(commission).toFixed(8), links };
}
