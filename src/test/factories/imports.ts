import type { ParsedImportPair } from "@/modules/imports/preview-types";
import type { FillSourceRow, ParsedRow, PerformanceSourceRow } from "@/modules/tradovate/types";

function parsed<T>(rowNumber: number, value: T): ParsedRow<T> {
  return { rowNumber, value, sourceHash: `hash-${rowNumber}` };
}

function fill(overrides: Partial<FillSourceRow> = {}, rowNumber = 2): ParsedRow<FillSourceRow> {
  return parsed(rowNumber, {
    fillId: `fill-${rowNumber}`,
    orderId: `order-${rowNumber}`,
    contractId: "contract-1",
    timestampUtc: new Date(`2026-08-0${rowNumber - 1}T00:00:00.000Z`),
    sourceTradeDate: `2026-08-0${rowNumber - 1}`,
    action: rowNumber === 2 ? "BUY" : "SELL",
    quantity: "1.00000000",
    price: rowNumber === 2 ? "100.00000000" : "110.00000000",
    sourceActive: true,
    accountId: "A-1",
    accountLabel: "PA-TEST-1",
    contract: "MNQZ6",
    product: "MNQ",
    symbol: "MNQ",
    productDescription: "Micro E-mini Nasdaq-100",
    commission: "1.00000000",
    ...overrides,
  });
}

function performance(overrides: Partial<PerformanceSourceRow> = {}): ParsedRow<PerformanceSourceRow> {
  const boughtAtUtc = new Date("2026-08-01T00:00:00.000Z");
  const soldAtUtc = new Date("2026-08-02T00:00:00.000Z");
  return parsed(2, {
    symbol: "MNQZ6",
    priceFormat: "-2",
    priceFormatType: "0",
    tickSize: "0.25000000",
    buyFillId: "fill-2",
    sellFillId: "fill-3",
    quantity: "1.00000000",
    buyPrice: "100.00000000",
    sellPrice: "110.00000000",
    grossPnl: "20.00000000",
    boughtAtUtc,
    soldAtUtc,
    entryAtUtc: boughtAtUtc,
    exitAtUtc: soldAtUtc,
    direction: "LONG",
    durationMs: 86_400_000,
    ...overrides,
  });
}

export function makeParsedPair(): ParsedImportPair {
  return {
    performance: { rows: [performance()], headers: [], warnings: [] },
    fills: { rows: [fill({}, 2), fill({}, 3)], headers: [], warnings: [] },
  };
}

export function pairWithAccounts(first: string, second: string): ParsedImportPair {
  const pair = makeParsedPair();
  pair.fills.rows[0].value.accountId = first;
  pair.fills.rows[1].value.accountId = second;
  return pair;
}

export function pairMissingSellFill(): ParsedImportPair {
  const pair = makeParsedPair();
  pair.fills.rows.pop();
  return pair;
}

export function pairWithExtraFill(): ParsedImportPair {
  const pair = makeParsedPair();
  pair.fills.rows.push(fill({ fillId: "fill-extra" }, 4));
  return pair;
}

export function pairWithQuantityMismatch(): ParsedImportPair {
  const pair = makeParsedPair();
  pair.performance.rows[0].value.quantity = "0.50000000";
  return pair;
}
