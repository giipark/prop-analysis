import { describe, expect, it } from "vitest";
import { csvFixture } from "@/test/factories/tradovate";
import { parsePerformanceCsv } from "./parse-performance";

describe("parsePerformanceCsv", () => {
  it("derives direction and timing without floating-point money", async () => {
    const result = await parsePerformanceCsv(csvFixture("performance-small.csv"));

    expect(result.rows[0].value).toMatchObject({
      direction: "LONG",
      quantity: "1.00000000",
      grossPnl: "435.00000000",
      durationMs: 42_000,
    });
    expect(result.rows[1].value).toMatchObject({
      direction: "SHORT",
      grossPnl: "-150.00000000",
      durationMs: null,
    });
    expect(result.warnings).toContainEqual(expect.objectContaining({
      code: "MISSING_OPTIONAL_DURATION",
      fileType: "PERFORMANCE",
      rowNumber: 3,
      field: "duration",
    }));
  });
});
