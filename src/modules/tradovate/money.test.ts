import { describe, expect, it } from "vitest";
import { parseAccountingDecimal } from "./money";

describe("parseAccountingDecimal", () => {
  it.each([
    ["$435.00", "435.00"],
    ["$(160.00)", "-160.00"],
    ["1,234.50", "1234.50"],
    ["  -0.25 ", "-0.25"],
  ])("parses %s as %s", (source, expected) => {
    expect(parseAccountingDecimal(source).toFixed(2)).toBe(expected);
  });

  it("rejects an empty value", () => {
    expect(() => parseAccountingDecimal(" ")).toThrowError(/decimal/i);
  });
});
