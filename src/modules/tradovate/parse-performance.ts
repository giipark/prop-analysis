import { invalidField, optionalField, readCsvTable, requiredField, type CsvInput } from "./csv-input";
import { decimalStorage } from "./money";
import { parseDurationMs, parsePerformanceTimestamp } from "./timestamps";
import type { ImportIssue, ParseResult, PerformanceSourceRow } from "./types";

const mandatoryHeaders = [
  "symbol", "buyFillId", "sellFillId", "qty", "buyPrice", "sellPrice", "pnl",
  "boughtTimestamp", "soldTimestamp",
] as const;
const knownHeaders = [
  "symbol", "_priceFormat", "_priceFormatType", "_tickSize", "buyFillId", "sellFillId", "qty",
  "buyPrice", "sellPrice", "pnl", "boughtTimestamp", "soldTimestamp", "duration",
] as const;

export async function parsePerformanceCsv(input: CsvInput): Promise<ParseResult<PerformanceSourceRow>> {
  const table = await readCsvTable(input, { fileType: "PERFORMANCE", mandatoryHeaders, knownHeaders });
  const warnings: ImportIssue[] = [...table.warnings];
  const rows = table.rows.map(({ record, rowNumber, sourceHash }) => {
    try {
      const boughtAtUtc = parsePerformanceTimestamp(requiredField(record, "boughtTimestamp", "PERFORMANCE", rowNumber));
      const soldAtUtc = parsePerformanceTimestamp(requiredField(record, "soldTimestamp", "PERFORMANCE", rowNumber));
      if (boughtAtUtc.getTime() === soldAtUtc.getTime()) invalidField("PERFORMANCE", rowNumber, "boughtTimestamp");
      const direction = boughtAtUtc < soldAtUtc ? "LONG" as const : "SHORT" as const;
      const duration = optionalField(record, "duration");
      if (duration === null) warnings.push({
        code: "MISSING_OPTIONAL_DURATION",
        fileType: "PERFORMANCE",
        rowNumber,
        field: "duration",
        message: "Duration is missing and was stored as null.",
      });
      return {
        rowNumber,
        sourceHash,
        value: {
          symbol: requiredField(record, "symbol", "PERFORMANCE", rowNumber),
          priceFormat: optionalField(record, "_priceFormat"),
          priceFormatType: optionalField(record, "_priceFormatType"),
          tickSize: optionalField(record, "_tickSize") ? decimalStorage(record._tickSize) : null,
          buyFillId: requiredField(record, "buyFillId", "PERFORMANCE", rowNumber),
          sellFillId: requiredField(record, "sellFillId", "PERFORMANCE", rowNumber),
          quantity: decimalStorage(requiredField(record, "qty", "PERFORMANCE", rowNumber)),
          buyPrice: decimalStorage(requiredField(record, "buyPrice", "PERFORMANCE", rowNumber)),
          sellPrice: decimalStorage(requiredField(record, "sellPrice", "PERFORMANCE", rowNumber)),
          grossPnl: decimalStorage(requiredField(record, "pnl", "PERFORMANCE", rowNumber)),
          boughtAtUtc,
          soldAtUtc,
          entryAtUtc: direction === "LONG" ? boughtAtUtc : soldAtUtc,
          exitAtUtc: direction === "LONG" ? soldAtUtc : boughtAtUtc,
          direction,
          durationMs: parseDurationMs(duration ?? ""),
        },
      };
    } catch (error) {
      if (error && typeof error === "object" && "issue" in error) throw error;
      return invalidField("PERFORMANCE", rowNumber, "row");
    }
  });
  return { rows, headers: table.headers, warnings };
}
