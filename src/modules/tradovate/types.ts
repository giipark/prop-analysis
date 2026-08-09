export type CsvFileType = "PERFORMANCE" | "FILLS";

export type ImportIssue = {
  code: string;
  fileType: CsvFileType;
  rowNumber?: number;
  field?: string;
  message: string;
};

export class ImportParseError extends Error {
  readonly issue: ImportIssue;

  constructor(issue: ImportIssue) {
    super(issue.message);
    this.name = "ImportParseError";
    this.issue = issue;
  }
}

export type ParsedRow<T> = {
  rowNumber: number;
  value: T;
  sourceHash: string;
};

export type ParseResult<T> = {
  rows: ParsedRow<T>[];
  headers: string[];
  warnings: ImportIssue[];
};

export type TradeDirection = "LONG" | "SHORT";

export type PerformanceSourceRow = {
  symbol: string;
  priceFormat: string | null;
  priceFormatType: string | null;
  tickSize: string | null;
  buyFillId: string;
  sellFillId: string;
  quantity: string;
  buyPrice: string;
  sellPrice: string;
  grossPnl: string;
  boughtAtUtc: Date;
  soldAtUtc: Date;
  entryAtUtc: Date;
  exitAtUtc: Date;
  direction: TradeDirection;
  durationMs: number | null;
};

export type FillSourceRow = {
  fillId: string;
  orderId: string | null;
  contractId: string | null;
  timestampUtc: Date;
  sourceTradeDate: string;
  action: "BUY" | "SELL";
  quantity: string;
  price: string;
  sourceActive: boolean | null;
  accountId: string;
  accountLabel: string;
  contract: string;
  product: string;
  symbol: string;
  productDescription: string | null;
  commission: string;
};
