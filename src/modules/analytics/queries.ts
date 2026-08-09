import Decimal from "decimal.js";
import { getISOWeek, getISOWeekYear } from "date-fns";
import { formatInTimeZone, toZonedTime } from "date-fns-tz";
import { and, asc, eq, gte, ilike, inArray, lte, or, sql, type SQL } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@/modules/database/schema";
import {
  performanceFillLinks, performanceRecords, propAccounts, propFirms,
} from "@/modules/database/schema";
import { calculateMaxDrawdown, calculateMean, calculateMedian, calculateProfitFactor, calculateStreaks } from "./metrics";
import type {
  AnalyticsRecord, PortfolioBreakdowns, PortfolioFilter, PortfolioSeries, PortfolioSummary, SeriesPoint,
} from "./types";

type Database = NodePgDatabase<typeof schema>;

async function defaultDatabase(): Promise<Database> {
  return (await import("@/modules/database/client")).getDb();
}

export async function getPortfolioFilterOptions(database?: Database) {
  const db = database ?? await defaultDatabase();
  const [firms, accounts, symbols] = await Promise.all([
    db.select({ id: propFirms.id, label: propFirms.displayName }).from(propFirms).orderBy(propFirms.displayName),
    db.select({
      id: propAccounts.id,
      firmId: propAccounts.propFirmId,
      label: sql<string>`coalesce(${propAccounts.alias}, ${propAccounts.sourceLabel})`,
      status: propAccounts.status,
    }).from(propAccounts).orderBy(propAccounts.sourceLabel),
    db.selectDistinct({ value: performanceRecords.symbol }).from(performanceRecords)
      .where(eq(performanceRecords.isActive, true)).orderBy(performanceRecords.symbol),
  ]);
  return { firms, accounts, symbols: symbols.map((symbol) => symbol.value) };
}

const fixed = (value: Decimal) => value.toFixed(8);
const nullable = (value: Decimal | null) => value === null ? null : fixed(value);
export const MAX_ANALYTICS_RECORDS = 250_000;

export class AnalyticsRecordLimitError extends Error {
  readonly code = "ANALYTICS_RECORD_LIMIT_EXCEEDED";
  readonly status = 413;
}

function analyticsConditions(filter: PortfolioFilter, search?: string | null): SQL[] {
  const conditions: SQL[] = [
    eq(performanceRecords.isActive, true),
    sql`(${performanceRecords.exitAtUtc} at time zone ${filter.timeZone})::date >= ${filter.from}::date`,
    sql`(${performanceRecords.exitAtUtc} at time zone ${filter.timeZone})::date <= ${filter.to}::date`,
  ];
  if (filter.propFirmIds.length) conditions.push(inArray(propAccounts.propFirmId, filter.propFirmIds));
  if (filter.accountIds.length) conditions.push(inArray(performanceRecords.propAccountId, filter.accountIds));
  if (filter.symbols.length) conditions.push(inArray(performanceRecords.symbol, filter.symbols));
  if (filter.directions.length) conditions.push(inArray(performanceRecords.direction, filter.directions));
  if (filter.minQuantity !== null) conditions.push(gte(performanceRecords.quantity, filter.minQuantity));
  if (filter.maxQuantity !== null) conditions.push(lte(performanceRecords.quantity, filter.maxQuantity));
  const term = search?.trim();
  if (term) conditions.push(or(
    ilike(performanceRecords.symbol, `%${term}%`),
    ilike(propFirms.displayName, `%${term}%`),
    ilike(sql`coalesce(${propAccounts.alias}, ${propAccounts.sourceLabel})`, `%${term}%`),
  )!);
  return conditions;
}

function outcomeCondition(filter: PortfolioFilter): SQL | undefined {
  if (!filter.outcomes.length) return undefined;
  const selectedPnl = filter.pnlMode === "GROSS"
    ? sql`${performanceRecords.grossPnl}`
    : sql`(${performanceRecords.grossPnl} - coalesce(sum(${performanceFillLinks.allocatedCommission}), 0))`;
  return or(...filter.outcomes.map((outcome) => outcome === "WIN"
    ? sql`${selectedPnl} > 0`
    : outcome === "LOSS" ? sql`${selectedPnl} < 0` : sql`${selectedPnl} = 0`));
}

export async function getAnalyticsRecords(
  filter: PortfolioFilter,
  database?: Database,
  options: { search?: string | null } = {},
): Promise<AnalyticsRecord[]> {
  const db = database ?? await defaultDatabase();
  const conditions = analyticsConditions(filter, options.search);
  const outcome = outcomeCondition(filter);
  const grouped = db.select({ id: performanceRecords.id }).from(performanceRecords)
    .innerJoin(propAccounts, eq(propAccounts.id, performanceRecords.propAccountId))
    .innerJoin(propFirms, eq(propFirms.id, propAccounts.propFirmId))
    .leftJoin(performanceFillLinks, eq(performanceFillLinks.performanceRecordId, performanceRecords.id))
    .where(and(...conditions))
    .groupBy(performanceRecords.id, propAccounts.id, propFirms.id)
    .having(outcome)
    .as("bounded_analytics_records");
  const [total] = await db.select({ value: sql<number>`count(*)::int` }).from(grouped);
  if (total.value > MAX_ANALYTICS_RECORDS) {
    throw new AnalyticsRecordLimitError(`Analytics requests are limited to ${MAX_ANALYTICS_RECORDS} records.`);
  }

  const rows = await db.select({
    id: performanceRecords.id,
    buyFillId: performanceRecords.buyFillId,
    sellFillId: performanceRecords.sellFillId,
    exitedAt: performanceRecords.exitAtUtc,
    enteredAt: performanceRecords.entryAtUtc,
    symbol: performanceRecords.symbol,
    direction: performanceRecords.direction,
    quantity: performanceRecords.quantity,
    buyPrice: performanceRecords.buyPrice,
    sellPrice: performanceRecords.sellPrice,
    sourceTradeDate: performanceRecords.sourceTradeDate,
    durationMs: performanceRecords.durationMs,
    grossPnl: performanceRecords.grossPnl,
    commission: sql<string>`coalesce(sum(${performanceFillLinks.allocatedCommission}), 0)::text`,
    firmId: propFirms.id,
    firmName: propFirms.displayName,
    accountId: propAccounts.id,
    accountLabel: sql<string>`coalesce(${propAccounts.alias}, ${propAccounts.sourceLabel})`,
  }).from(performanceRecords)
    .innerJoin(propAccounts, eq(propAccounts.id, performanceRecords.propAccountId))
    .innerJoin(propFirms, eq(propFirms.id, propAccounts.propFirmId))
    .leftJoin(performanceFillLinks, eq(performanceFillLinks.performanceRecordId, performanceRecords.id))
    .where(and(...conditions))
    .groupBy(performanceRecords.id, propAccounts.id, propFirms.id)
    .having(outcome)
    .orderBy(asc(performanceRecords.exitAtUtc), asc(performanceRecords.buyFillId), asc(performanceRecords.sellFillId))
    .limit(MAX_ANALYTICS_RECORDS);

  const mapped = rows.map((row) => {
    const gross = new Decimal(row.grossPnl);
    const commission = new Decimal(row.commission);
    const net = gross.minus(commission);
    return {
      id: row.id,
      sourceKey: `${row.buyFillId}\u0000${row.sellFillId}`,
      exitedAt: row.exitedAt,
      enteredAt: row.enteredAt,
      symbol: row.symbol,
      direction: row.direction,
      quantity: row.quantity,
      buyPrice: row.buyPrice,
      sellPrice: row.sellPrice,
      sourceTradeDate: row.sourceTradeDate,
      durationMs: row.durationMs,
      grossPnl: fixed(gross),
      commission: fixed(commission),
      netPnl: fixed(net),
      selectedPnl: fixed(filter.pnlMode === "GROSS" ? gross : net),
      firmId: row.firmId,
      firmName: row.firmName,
      accountId: row.accountId,
      accountLabel: row.accountLabel,
    } satisfies AnalyticsRecord;
  });
  return mapped;
}

function groupRecords(
  records: AnalyticsRecord[],
  keyOf: (record: AnalyticsRecord) => string,
  labelOf: (record: AnalyticsRecord) => string = keyOf,
): SeriesPoint[] {
  const groups = new Map<string, { label: string; rows: AnalyticsRecord[] }>();
  for (const record of records) {
    const key = keyOf(record);
    const group = groups.get(key) ?? { label: labelOf(record), rows: [] };
    group.rows.push(record);
    groups.set(key, group);
  }
  return [...groups.entries()].sort(([, a], [, b]) => a.label.localeCompare(b.label)).map(([key, group]) => ({
    key,
    label: group.label,
    gross: fixed(Decimal.sum(0, ...group.rows.map((row) => row.grossPnl))),
    net: fixed(Decimal.sum(0, ...group.rows.map((row) => row.netPnl))),
    selected: fixed(Decimal.sum(0, ...group.rows.map((row) => row.selectedPnl))),
    contracts: fixed(Decimal.sum(0, ...group.rows.map((row) => row.quantity))),
    count: group.rows.length,
  }));
}

export async function getPortfolioSummary(filter: PortfolioFilter, database?: Database): Promise<PortfolioSummary> {
  const records = await getAnalyticsRecords(filter, database);
  const values = records.map((record) => new Decimal(record.selectedPnl));
  const gross = Decimal.sum(0, ...records.map((record) => record.grossPnl));
  const commission = Decimal.sum(0, ...records.map((record) => record.commission));
  const net = Decimal.sum(0, ...records.map((record) => record.netPnl));
  const selected = Decimal.sum(0, ...records.map((record) => record.selectedPnl));
  const contracts = Decimal.sum(0, ...records.map((record) => record.quantity));
  const winning = values.filter((value) => value.gt(0));
  const losing = values.filter((value) => value.lt(0));
  const breakEven = values.length - winning.length - losing.length;
  const rate = (count: number) => values.length ? new Decimal(count).div(values.length).mul(100) : null;
  const averageWin = calculateMean(winning);
  const averageLoss = calculateMean(losing);
  const payoffRatio = averageWin && averageLoss && !averageLoss.isZero() ? averageWin.div(averageLoss.abs()) : null;
  const dailyPoints = groupRecords(records, (record) => formatInTimeZone(record.exitedAt, filter.timeZone, "yyyy-MM-dd"));
  const daily = dailyPoints.map((point) => new Decimal(point.selected));
  const positiveDays = daily.filter((value) => value.gt(0));
  const negativeDays = daily.filter((value) => value.lt(0));
  const bestDay = daily.length ? Decimal.max(...daily) : null;
  const worstDay = daily.length ? Decimal.min(...daily) : null;
  const positiveTotal = Decimal.sum(0, ...positiveDays);
  const concentration = bestDay?.gt(0) && !positiveTotal.isZero() ? bestDay.div(positiveTotal).mul(100) : null;
  const streaks = calculateStreaks(values);
  return {
    grossPnl: fixed(gross),
    allocatedCommission: fixed(commission),
    netPnl: fixed(net),
    selectedPnl: fixed(selected),
    contracts: fixed(contracts),
    recordCount: records.length,
    wins: winning.length,
    losses: losing.length,
    breakEven,
    winRate: nullable(rate(winning.length)),
    lossRate: nullable(rate(losing.length)),
    breakEvenRate: nullable(rate(breakEven)),
    meanPnl: nullable(calculateMean(values)),
    medianPnl: nullable(calculateMedian(values)),
    averageWin: nullable(averageWin),
    averageLoss: nullable(averageLoss),
    profitFactor: nullable(calculateProfitFactor(values)),
    payoffRatio: nullable(payoffRatio),
    expectancy: values.length ? fixed(selected.div(values.length)) : null,
    pnlPerContract: contracts.isZero() ? null : fixed(selected.div(contracts)),
    bestRecord: values.length ? fixed(Decimal.max(...values)) : null,
    worstRecord: values.length ? fixed(Decimal.min(...values)) : null,
    maxDrawdown: fixed(calculateMaxDrawdown(values)),
    ...streaks,
    profitableDays: positiveDays.length,
    losingDays: negativeDays.length,
    averageDailyPnl: nullable(calculateMean(daily)),
    medianDailyPnl: nullable(calculateMedian(daily)),
    bestDay: nullable(bestDay),
    worstDay: nullable(worstDay),
    bestDayConcentration: nullable(concentration),
  };
}

export async function getPortfolioSeries(filter: PortfolioFilter, database?: Database): Promise<PortfolioSeries> {
  const records = await getAnalyticsRecords(filter, database);
  let gross = new Decimal(0), net = new Decimal(0), selected = new Decimal(0);
  return {
    cumulative: records.map((record) => {
      gross = gross.plus(record.grossPnl); net = net.plus(record.netPnl); selected = selected.plus(record.selectedPnl);
      return { exitedAt: record.exitedAt.toISOString(), gross: fixed(gross), net: fixed(net), selected: fixed(selected), sourceKey: record.sourceKey };
    }),
    daily: groupRecords(records, (record) => formatInTimeZone(record.exitedAt, filter.timeZone, "yyyy-MM-dd")),
  };
}

function durationBucket(durationMs: number | null): string {
  if (durationMs === null) return "Unknown";
  if (durationMs < 60_000) return "< 1m";
  if (durationMs < 5 * 60_000) return "1–5m";
  if (durationMs < 15 * 60_000) return "5–15m";
  return "15m+";
}

export async function getBreakdowns(filter: PortfolioFilter, database?: Database): Promise<PortfolioBreakdowns> {
  const records = await getAnalyticsRecords(filter, database);
  return {
    direction: groupRecords(records, (record) => record.direction),
    symbol: groupRecords(records, (record) => record.symbol),
    quantity: groupRecords(records, (record) => new Decimal(record.quantity).toString()),
    duration: groupRecords(records, (record) => durationBucket(record.durationMs)),
    entryHour: groupRecords(records, (record) => formatInTimeZone(record.enteredAt, filter.timeZone, "HH:00")),
    weekday: groupRecords(records, (record) => formatInTimeZone(record.exitedAt, filter.timeZone, "EEE")),
    day: groupRecords(records, (record) => formatInTimeZone(record.exitedAt, filter.timeZone, "yyyy-MM-dd")),
    week: groupRecords(records, (record) => {
      const zoned = toZonedTime(record.exitedAt, filter.timeZone);
      return `${getISOWeekYear(zoned)}-W${String(getISOWeek(zoned)).padStart(2, "0")}`;
    }),
    month: groupRecords(records, (record) => formatInTimeZone(record.exitedAt, filter.timeZone, "yyyy-MM")),
    firm: groupRecords(records, (record) => record.firmId, (record) => record.firmName),
    account: groupRecords(records, (record) => record.accountId, (record) => record.accountLabel),
  };
}
