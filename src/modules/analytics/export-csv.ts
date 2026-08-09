import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@/modules/database/schema";
import { listPerformanceRecords, sortByExitDesc, type PerformanceRecordDto, type RecordSort } from "./record-query";
import type { PortfolioFilter } from "./types";

type Database = NodePgDatabase<typeof schema>;
type ExportRecord = Omit<PerformanceRecordDto, "id" | "selectedPnl">;

export class ExportLimitError extends Error {
  readonly code = "EXPORT_ROW_LIMIT_EXCEEDED";
  readonly status = 413;
}

export function escapeSpreadsheetCell(value: string): string {
  return /^[\t\r ]*[=+\-@]/.test(value) ? `'${value}` : value;
}

function csvCell(value: string | number | null): string {
  const safe = escapeSpreadsheetCell(value === null ? "" : String(value));
  return `"${safe.replaceAll('"', '""')}"`;
}

const headers = [
  "Exit Date", "Symbol", "Direction", "Quantity", "Buy Price", "Sell Price", "Gross PnL",
  "Allocated Commission", "Net PnL", "Entry UTC", "Exit UTC", "Duration Ms", "Prop Firm", "Account",
];

export function recordsToCsv(records: ExportRecord[]): string {
  const rows = records.map((record) => [
    record.exitDate, record.symbol, record.direction, record.quantity, record.buyPrice, record.sellPrice,
    record.grossPnl, record.commission, record.netPnl, record.enteredAt, record.exitedAt,
    record.durationMs, record.firmName, record.accountLabel,
  ].map(csvCell).join(","));
  return `\uFEFF${headers.join(",")}\r\n${rows.join("\r\n")}${rows.length ? "\r\n" : ""}`;
}

export async function exportFilteredRecords(
  filter: PortfolioFilter,
  options: { search?: string | null; sort?: RecordSort } = {},
  database?: Database,
): Promise<string> {
  const page = await listPerformanceRecords(
    filter,
    { cursor: null, limit: 250_001, search: options.search },
    options.sort ?? sortByExitDesc,
    database,
  );
  if (page.items.length > 250_000) throw new ExportLimitError("One export is limited to 250,000 rows.");
  return recordsToCsv(page.items);
}
