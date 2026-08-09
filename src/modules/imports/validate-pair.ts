import Decimal from "decimal.js";
import type { ImportIssue } from "@/modules/tradovate/types";
import { allocateFillCommission, type CommissionLink } from "./commission-allocation";
import type {
  ParsedImportPair,
  PreviewTotals,
  ValidatedPerformanceRecord,
  ValidationResult,
} from "./preview-types";
import { deriveProposedRange } from "./range";

function issue(code: string, fileType: "PERFORMANCE" | "FILLS", message: string, details: Partial<ImportIssue> = {}): ImportIssue {
  return { code, fileType, message, ...details };
}

function sourceKey(buyFillId: string, sellFillId: string): string {
  return `${buyFillId}\u0000${sellFillId}`;
}

function emptyTotals(performanceRows: number, fillRows: number): PreviewTotals {
  return {
    performanceRows,
    fillRows,
    contracts: "0.00000000",
    grossPnl: "0.00000000",
    allocatedCommission: "0.00000000",
    totalFillCommission: "0.00000000",
    netPnl: "0.00000000",
  };
}

export function validateImportPair(input: ParsedImportPair): ValidationResult {
  const errors: ImportIssue[] = [];
  const warnings: ImportIssue[] = [...input.performance.warnings, ...input.fills.warnings];
  const fills = input.fills.rows;
  const accountKeys = new Map<string, { externalId: string; label: string }>();
  for (const row of fills) {
    const account = { externalId: row.value.accountId, label: row.value.accountLabel };
    if (account.externalId && account.label) {
      accountKeys.set(`${account.externalId}\u0000${account.label}`, account);
    }
  }
  const accounts = [...accountKeys.values()];
  if (accounts.length !== 1) {
    errors.push(issue(
      accounts.length === 0 ? "ACCOUNT_NOT_DETECTED" : "MULTIPLE_ACCOUNTS",
      "FILLS",
      accounts.length === 0 ? "No account was detected." : "More than one account was detected.",
      { field: "Account" },
    ));
  }

  const fillById = new Map<string, typeof fills[number]>();
  for (const fill of fills) {
    if (fillById.has(fill.value.fillId)) {
      errors.push(issue("DUPLICATE_FILL_SOURCE_KEY", "FILLS", "A Fill ID occurs more than once.", {
        rowNumber: fill.rowNumber,
        field: "Fill ID",
      }));
    } else {
      fillById.set(fill.value.fillId, fill);
    }
  }

  const linksByFill = new Map<string, CommissionLink[]>();
  const referencedFillIds = new Set<string>();
  const performance: ValidatedPerformanceRecord[] = [];
  for (const row of input.performance.rows) {
    const { buyFillId, sellFillId } = row.value;
    const buy = fillById.get(buyFillId);
    const sell = fillById.get(sellFillId);
    if (!buy || !sell) {
      errors.push(issue("MISSING_FILL_REFERENCE", "PERFORMANCE", "A referenced Fill is missing.", {
        rowNumber: row.rowNumber,
        field: !buy ? "buyFillId" : "sellFillId",
      }));
      continue;
    }
    referencedFillIds.add(buyFillId);
    referencedFillIds.add(sellFillId);
    if (buy.value.action !== "BUY" || sell.value.action !== "SELL") {
      errors.push(issue("FILL_ACTION_MISMATCH", "PERFORMANCE", "A referenced Fill has the wrong action.", {
        rowNumber: row.rowNumber,
      }));
      continue;
    }

    const key = sourceKey(buyFillId, sellFillId);
    linksByFill.set(buyFillId, [
      ...(linksByFill.get(buyFillId) ?? []),
      { performanceSourceKey: key, role: "BUY", matchedQuantity: row.value.quantity },
    ]);
    linksByFill.set(sellFillId, [
      ...(linksByFill.get(sellFillId) ?? []),
      { performanceSourceKey: key, role: "SELL", matchedQuantity: row.value.quantity },
    ]);

    const direction = buy.value.timestampUtc < sell.value.timestampUtc ? "LONG" as const : "SHORT" as const;
    const exitFill = direction === "LONG" ? sell : buy;
    performance.push({
      ...row,
      value: {
        ...row.value,
        boughtAtUtc: buy.value.timestampUtc,
        soldAtUtc: sell.value.timestampUtc,
        entryAtUtc: direction === "LONG" ? buy.value.timestampUtc : sell.value.timestampUtc,
        exitAtUtc: exitFill.value.timestampUtc,
        direction,
        sourceTradeDate: exitFill.value.sourceTradeDate,
      },
    });
  }

  for (const fill of fills) {
    if (!referencedFillIds.has(fill.value.fillId)) {
      warnings.push(issue("UNMATCHED_FILL", "FILLS", "A Fill is not referenced by Performance data.", {
        rowNumber: fill.rowNumber,
        field: "Fill ID",
      }));
    }
  }

  const allocations = [] as ValidationResult["allocations"];
  for (const [fillId, links] of linksByFill) {
    const fill = fillById.get(fillId)!;
    try {
      allocations.push(...allocateFillCommission({
        fillId,
        quantity: fill.value.quantity,
        commission: fill.value.commission,
      }, links));
    } catch {
      errors.push(issue("QUANTITY_MISMATCH", "FILLS", "Linked quantity does not match the Fill quantity.", {
        rowNumber: fill.rowNumber,
        field: "Quantity",
      }));
    }
  }

  const totals = emptyTotals(performance.length, fills.length);
  totals.contracts = Decimal.sum(0, ...performance.map((row) => row.value.quantity)).toFixed(8);
  totals.grossPnl = Decimal.sum(0, ...performance.map((row) => row.value.grossPnl)).toFixed(8);
  totals.allocatedCommission = Decimal.sum(0, ...allocations.map((allocation) => allocation.amount)).toFixed(8);
  totals.totalFillCommission = Decimal.sum(0, ...fills.map((row) => row.value.commission)).toFixed(8);
  totals.netPnl = new Decimal(totals.grossPnl).minus(totals.allocatedCommission).toFixed(8);

  return {
    accepted: errors.length === 0,
    account: accounts.length === 1 ? accounts[0] : null,
    proposedRange: deriveProposedRange(fills.map((row) => row.value.sourceTradeDate)),
    performance,
    fills,
    allocations,
    totals,
    errors,
    warnings,
  };
}
