import { createReadStream } from "node:fs";
import Decimal from "decimal.js";
import { parseFillsCsv } from "@/modules/tradovate/parse-fills";
import { parsePerformanceCsv } from "@/modules/tradovate/parse-performance";
import { validateImportPair } from "./validate-pair";

export type ReferenceReport = {
  performanceRows: number;
  fillRows: number;
  roundTripContracts: string;
  grossPnl: string;
  totalCommission: string;
  netPnl: string;
  wins: number;
  losses: number;
  breakEven: number;
  winRate: string;
  missingFillReferences: number;
  quantityMismatches: number;
};

const expectedReferenceReport: ReferenceReport = {
  performanceRows: 160,
  fillRows: 226,
  roundTripContracts: "274",
  grossPnl: "2674.00",
  totalCommission: "313.80",
  netPnl: "2360.20",
  wins: 104,
  losses: 54,
  breakEven: 2,
  winRate: "65.00",
  missingFillReferences: 0,
  quantityMismatches: 0,
};

export async function verifyReferencePair(performancePath: string, fillsPath: string): Promise<ReferenceReport> {
  const [performance, fills] = await Promise.all([
    parsePerformanceCsv({ name: "Performance.csv", stream: () => createReadStream(performancePath) }),
    parseFillsCsv({ name: "Fills.csv", stream: () => createReadStream(fillsPath) }),
  ]);
  const validation = validateImportPair({ performance, fills });
  const pnl = performance.rows.map((row) => new Decimal(row.value.grossPnl));
  const wins = pnl.filter((value) => value.gt(0)).length;
  const losses = pnl.filter((value) => value.lt(0)).length;
  const breakEven = pnl.length - wins - losses;
  const winRate = pnl.length === 0 ? new Decimal(0) : new Decimal(wins).div(pnl.length).mul(100);

  return {
    performanceRows: performance.rows.length,
    fillRows: fills.rows.length,
    roundTripContracts: new Decimal(validation.totals.contracts).toString(),
    grossPnl: new Decimal(validation.totals.grossPnl).toFixed(2),
    totalCommission: new Decimal(validation.totals.allocatedCommission).toFixed(2),
    netPnl: new Decimal(validation.totals.netPnl).toFixed(2),
    wins,
    losses,
    breakEven,
    winRate: winRate.toFixed(2),
    missingFillReferences: validation.errors.filter((error) => error.code === "MISSING_FILL_REFERENCE").length,
    quantityMismatches: validation.errors.filter((error) => error.code === "QUANTITY_MISMATCH").length,
  };
}

export function assertExpectedReferenceReport(report: ReferenceReport): void {
  for (const [field, expected] of Object.entries(expectedReferenceReport) as Array<[
    keyof ReferenceReport,
    ReferenceReport[keyof ReferenceReport],
  ]>) {
    if (report[field] !== expected) {
      throw new Error(`Reference report mismatch for ${field}: expected ${expected}, received ${report[field]}.`);
    }
  }
}
