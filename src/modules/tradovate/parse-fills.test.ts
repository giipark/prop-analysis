import { describe, expect, it } from "vitest";
import { csvFixture, csvText } from "@/test/factories/tradovate";
import { parseFillsCsv } from "./parse-fills";

describe("parseFillsCsv", () => {
  it("normalizes the raw Fills timestamp as the canonical UTC instant", async () => {
    const result = await parseFillsCsv(csvFixture("fills-small.csv"));

    expect(result.rows[0]).toMatchObject({
      rowNumber: 2,
      value: {
        fillId: "fill-1",
        accountId: "account-1",
        accountLabel: "PA-TEST-1",
        action: "BUY",
        quantity: "1.00000000",
        price: "28315.75000000",
        commission: "1.55000000",
      },
    });
    expect(result.rows[0].value.timestampUtc.toISOString()).toBe("2026-08-01T00:04:46.000Z");
    expect(result.rows[0].sourceHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("rejects a duplicate mandatory header", async () => {
    const header = "_timestamp,_tradeDate,_accountId,Fill ID,Fill ID,Account,B/S,Quantity,Price,Contract,Product,commission\n";
    await expect(parseFillsCsv(csvText("Fills.csv", header))).rejects.toMatchObject({
      issue: { code: "DUPLICATE_HEADER", fileType: "FILLS", field: "Fill ID" },
    });
  });
});
