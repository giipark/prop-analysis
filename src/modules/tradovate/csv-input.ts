import type { Readable } from "node:stream";
import { parse } from "csv-parse";
import { hashNormalizedRow } from "./hash-row";
import { ImportParseError, type CsvFileType, type ImportIssue } from "./types";

export type CsvInput = {
  name: string;
  stream: () => Readable;
};

export type CsvTableRow = {
  rowNumber: number;
  values: string[];
  record: Record<string, string>;
  sourceHash: string;
};

export type CsvTable = {
  headers: string[];
  rows: CsvTableRow[];
  warnings: ImportIssue[];
};

type CsvContract = {
  fileType: CsvFileType;
  mandatoryHeaders: readonly string[];
  knownHeaders: readonly string[];
};

function parseError(fileType: CsvFileType, code: string, message: string, details: Partial<ImportIssue> = {}) {
  return new ImportParseError({ code, fileType, message, ...details });
}

export async function readCsvTable(input: CsvInput, contract: CsvContract): Promise<CsvTable> {
  const records: string[][] = [];
  try {
    const parser = input.stream().pipe(parse({ bom: true, skip_empty_lines: true }));
    for await (const record of parser) records.push(record as string[]);
  } catch {
    throw parseError(contract.fileType, "INVALID_CSV", `The ${contract.fileType} file is not valid CSV.`);
  }

  if (records.length === 0) {
    throw parseError(contract.fileType, "MISSING_HEADER", `The ${contract.fileType} file has no header row.`, {
      rowNumber: 1,
    });
  }

  const headers = records[0].map((header) => header.trim());
  for (const mandatory of contract.mandatoryHeaders) {
    const count = headers.filter((header) => header === mandatory).length;
    if (count > 1) {
      throw parseError(contract.fileType, "DUPLICATE_HEADER", `A mandatory header is duplicated.`, {
        rowNumber: 1,
        field: mandatory,
      });
    }
    if (count === 0) {
      throw parseError(contract.fileType, "MISSING_HEADER", `A mandatory header is missing.`, {
        rowNumber: 1,
        field: mandatory,
      });
    }
  }

  const known = new Set(contract.knownHeaders);
  const warnings: ImportIssue[] = headers
    .filter((header) => !known.has(header))
    .map((field) => ({
      code: "UNKNOWN_OPTIONAL_COLUMN",
      fileType: contract.fileType,
      rowNumber: 1,
      field,
      message: "An unfamiliar optional column was ignored.",
    }));

  const rows = records.slice(1).map((values, index) => {
    const rowNumber = index + 2;
    if (values.length !== headers.length) {
      throw parseError(contract.fileType, "INVALID_COLUMN_COUNT", `A CSV row has the wrong number of columns.`, {
        rowNumber,
      });
    }
    return {
      rowNumber,
      values,
      record: Object.fromEntries(headers.map((header, headerIndex) => [header, values[headerIndex] ?? ""])),
      sourceHash: hashNormalizedRow(headers, values),
    };
  });

  return { headers, rows, warnings };
}

export function requiredField(
  record: Record<string, string>,
  field: string,
  fileType: CsvFileType,
  rowNumber: number,
): string {
  const value = record[field]?.trim();
  if (!value) {
    throw parseError(fileType, "INVALID_VALUE", `A mandatory value is empty.`, { rowNumber, field });
  }
  return value;
}

export function optionalField(record: Record<string, string>, field: string): string | null {
  const value = record[field]?.trim();
  return value ? value : null;
}

export function invalidField(fileType: CsvFileType, rowNumber: number, field: string): never {
  throw parseError(fileType, "INVALID_VALUE", `A field contains an invalid value.`, { rowNumber, field });
}
