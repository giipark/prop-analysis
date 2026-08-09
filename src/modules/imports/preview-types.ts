import type {
  FillSourceRow,
  ImportIssue,
  ParsedRow,
  ParseResult,
  PerformanceSourceRow,
} from "@/modules/tradovate/types";

export type ParsedImportPair = {
  performance: ParseResult<PerformanceSourceRow>;
  fills: ParseResult<FillSourceRow>;
};

export type DateRange = { from: string; to: string };

export type ValidatedPerformanceRecord = ParsedRow<PerformanceSourceRow & {
  sourceTradeDate: string;
}>;

export type ValidatedFill = ParsedRow<FillSourceRow>;

export type CommissionAllocation = {
  fillId: string;
  performanceSourceKey: string;
  role: "BUY" | "SELL";
  matchedQuantity: string;
  amount: string;
};

export type PreviewTotals = {
  performanceRows: number;
  fillRows: number;
  contracts: string;
  grossPnl: string;
  allocatedCommission: string;
  totalFillCommission: string;
  netPnl: string;
};

export type ValidationResult = {
  accepted: boolean;
  account: { externalId: string; label: string } | null;
  proposedRange: DateRange | null;
  performance: ValidatedPerformanceRecord[];
  fills: ValidatedFill[];
  allocations: CommissionAllocation[];
  totals: PreviewTotals;
  errors: ImportIssue[];
  warnings: ImportIssue[];
};

export type ImportPreview = ValidationResult;
