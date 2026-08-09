import { invalidField, optionalField, readCsvTable, requiredField, type CsvInput } from "./csv-input";
import { decimalStorage } from "./money";
import { parseUtcTimestamp } from "./timestamps";
import type { FillSourceRow, ParseResult } from "./types";

const mandatoryHeaders = [
  "_timestamp", "_tradeDate", "_accountId", "Fill ID", "Account", "B/S",
  "Quantity", "Price", "Contract", "Product", "commission",
] as const;

const knownHeaders = [
  "_id", "_orderId", "_contractId", "_timestamp", "_tradeDate", "_action", "_qty", "_price",
  "_active", "_accountId", "Fill ID", "Order ID", "Timestamp", "Date", "Account", "B/S",
  "Quantity", "Price", "_priceFormat", "_priceFormatType", "_tickSize", "Contract", "Product",
  "Product Description", "commission",
] as const;

function parseAction(value: string, rowNumber: number): "BUY" | "SELL" {
  const normalized = value.trim().toUpperCase();
  if (normalized === "BUY") return "BUY";
  if (normalized === "SELL") return "SELL";
  return invalidField("FILLS", rowNumber, "B/S");
}

function parseActive(value: string | null, rowNumber: number): boolean | null {
  if (value === null) return null;
  if (value.toLowerCase() === "true") return true;
  if (value.toLowerCase() === "false") return false;
  return invalidField("FILLS", rowNumber, "_active");
}

export async function parseFillsCsv(input: CsvInput): Promise<ParseResult<FillSourceRow>> {
  const table = await readCsvTable(input, { fileType: "FILLS", mandatoryHeaders, knownHeaders });
  const rows = table.rows.map(({ record, rowNumber, sourceHash }) => {
    try {
      const sourceTradeDate = requiredField(record, "_tradeDate", "FILLS", rowNumber);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(sourceTradeDate)) invalidField("FILLS", rowNumber, "_tradeDate");
      const product = requiredField(record, "Product", "FILLS", rowNumber);
      return {
        rowNumber,
        sourceHash,
        value: {
          fillId: requiredField(record, "Fill ID", "FILLS", rowNumber),
          orderId: optionalField(record, "_orderId") ?? optionalField(record, "Order ID"),
          contractId: optionalField(record, "_contractId"),
          timestampUtc: parseUtcTimestamp(requiredField(record, "_timestamp", "FILLS", rowNumber)),
          sourceTradeDate,
          action: parseAction(requiredField(record, "B/S", "FILLS", rowNumber), rowNumber),
          quantity: decimalStorage(requiredField(record, "Quantity", "FILLS", rowNumber)),
          price: decimalStorage(requiredField(record, "Price", "FILLS", rowNumber)),
          sourceActive: parseActive(optionalField(record, "_active"), rowNumber),
          accountId: requiredField(record, "_accountId", "FILLS", rowNumber),
          accountLabel: requiredField(record, "Account", "FILLS", rowNumber),
          contract: requiredField(record, "Contract", "FILLS", rowNumber),
          product,
          symbol: product,
          productDescription: optionalField(record, "Product Description"),
          commission: decimalStorage(requiredField(record, "commission", "FILLS", rowNumber)),
        },
      };
    } catch (error) {
      if (error && typeof error === "object" && "issue" in error) throw error;
      return invalidField("FILLS", rowNumber, "row");
    }
  });
  return { rows, headers: table.headers, warnings: table.warnings };
}
