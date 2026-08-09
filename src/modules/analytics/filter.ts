import Decimal from "decimal.js";
import type { PnlMode, PortfolioFilter, TradeOutcome } from "./types";

type SearchInput = URLSearchParams | Record<string, string | string[] | undefined>;

function toParams(input: SearchInput): URLSearchParams {
  if (input instanceof URLSearchParams) return new URLSearchParams(input);
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) {
    for (const item of Array.isArray(value) ? value : value === undefined ? [] : [value]) params.append(key, item);
  }
  return params;
}

function unique(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))].sort();
}

function validIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(+year, +month - 1, +day));
  return date.getUTCFullYear() === +year && date.getUTCMonth() === +month - 1 && date.getUTCDate() === +day;
}

function validTimeZone(value: string): boolean {
  try { new Intl.DateTimeFormat("en-US", { timeZone: value }).format(); return true; } catch { return false; }
}

function defaultRange() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const to = `${value.year}-${value.month}-${value.day}`;
  return { from: `${value.year}-${value.month}-01`, to };
}

function decimalOrNull(value: string | null, field: string): string | null {
  if (!value?.trim()) return null;
  try {
    const decimal = new Decimal(value.trim());
    if (decimal.isNegative()) throw new Error();
    return decimal.toString();
  } catch {
    throw new Error(`${field} must be a non-negative decimal.`);
  }
}

function enumValues<T extends string>(values: string[], allowed: readonly T[], field: string): T[] {
  const normalized = unique(values);
  if (normalized.some((value) => !allowed.includes(value as T))) throw new Error(`${field} contains an invalid value.`);
  return normalized as T[];
}

export function normalizePortfolioFilter(filter: PortfolioFilter): PortfolioFilter {
  if (!validIsoDate(filter.from) || !validIsoDate(filter.to) || filter.from > filter.to) throw new Error("Invalid date range.");
  if (!validTimeZone(filter.timeZone)) throw new Error("Invalid time zone.");
  const minQuantity = decimalOrNull(filter.minQuantity, "minQuantity");
  const maxQuantity = decimalOrNull(filter.maxQuantity, "maxQuantity");
  if (minQuantity && maxQuantity && new Decimal(minQuantity).gt(maxQuantity)) throw new Error("Invalid quantity range.");
  return {
    from: filter.from,
    to: filter.to,
    timeZone: filter.timeZone,
    propFirmIds: unique(filter.propFirmIds),
    accountIds: unique(filter.accountIds),
    symbols: unique(filter.symbols),
    directions: enumValues(filter.directions, ["LONG", "SHORT"] as const, "directions"),
    outcomes: enumValues(filter.outcomes, ["WIN", "LOSS", "BREAK_EVEN"] as const, "outcomes"),
    minQuantity,
    maxQuantity,
    pnlMode: enumValues([filter.pnlMode], ["GROSS", "NET"] as const, "pnlMode")[0] as PnlMode,
  };
}

export function parsePortfolioFilter(input: SearchInput): PortfolioFilter {
  const params = toParams(input);
  const fallback = defaultRange();
  return normalizePortfolioFilter({
    from: params.get("from") ?? fallback.from,
    to: params.get("to") ?? fallback.to,
    timeZone: params.get("timeZone") ?? "Asia/Seoul",
    propFirmIds: params.getAll("firm"),
    accountIds: params.getAll("account"),
    symbols: params.getAll("symbol"),
    directions: params.getAll("direction") as Array<"LONG" | "SHORT">,
    outcomes: params.getAll("outcome") as TradeOutcome[],
    minQuantity: params.get("minQuantity"),
    maxQuantity: params.get("maxQuantity"),
    pnlMode: (params.get("pnlMode") ?? "NET") as PnlMode,
  });
}

export function serializePortfolioFilter(filter: PortfolioFilter): URLSearchParams {
  const normalized = normalizePortfolioFilter(filter);
  const params = new URLSearchParams({
    from: normalized.from,
    to: normalized.to,
    timeZone: normalized.timeZone,
    pnlMode: normalized.pnlMode,
  });
  for (const [key, values] of [
    ["firm", normalized.propFirmIds], ["account", normalized.accountIds], ["symbol", normalized.symbols],
    ["direction", normalized.directions], ["outcome", normalized.outcomes],
  ] as const) for (const value of values) params.append(key, value);
  if (normalized.minQuantity !== null) params.set("minQuantity", normalized.minQuantity);
  if (normalized.maxQuantity !== null) params.set("maxQuantity", normalized.maxQuantity);
  return params;
}
