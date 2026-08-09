import { describe, expect, it } from "vitest";
import { escapeSpreadsheetCell, recordsToCsv } from "./export-csv";

describe("safe records CSV", () => {
  it.each(["=1+1", "+SUM(A:A)", "-2+3", "@cmd"])('escapes formula-like value "%s"', (value) => {
    expect(escapeSpreadsheetCell(value)).toBe(`'${value}`);
  });

  it("writes a UTF-8 BOM, stable headers, and quoted cells", () => {
    const csv = recordsToCsv([{
      exitDate: "2026-08-01", symbol: "MNQ", direction: "LONG", quantity: "1.00000000",
      buyPrice: "100.00000000", sellPrice: "110.00000000", grossPnl: "20.00000000",
      commission: "2.00000000", netPnl: "18.00000000", enteredAt: "2026-08-01T00:00:00.000Z",
      exitedAt: "2026-08-01T00:01:00.000Z", durationMs: 60_000, firmName: "APEX", accountLabel: "=unsafe",
    }]);
    expect(csv.startsWith("\uFEFFExit Date,Symbol,Direction")).toBe(true);
    expect(csv).toContain("\"'=unsafe\"");
  });
});
