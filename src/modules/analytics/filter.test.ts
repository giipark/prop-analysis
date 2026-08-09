import { describe, expect, it } from "vitest";
import { sampleMultiSelectFilter } from "./analytics.test-support";
import { parsePortfolioFilter, serializePortfolioFilter } from "./filter";

describe("portfolio filter", () => {
  it("round-trips a normalized multi-firm multi-account filter", () => {
    const encoded = serializePortfolioFilter(sampleMultiSelectFilter);
    expect(parsePortfolioFilter(encoded)).toEqual(sampleMultiSelectFilter);
  });

  it("sorts and deduplicates repeated selections", () => {
    const encoded = serializePortfolioFilter({
      ...sampleMultiSelectFilter,
      symbols: ["NQ", "MNQ", "NQ"],
      accountIds: ["account-b", "account-a", "account-b"],
    });
    expect(parsePortfolioFilter(encoded)).toMatchObject({
      symbols: ["MNQ", "NQ"],
      accountIds: ["account-a", "account-b"],
    });
  });

  it("rejects an invalid date range and timezone", () => {
    expect(() => parsePortfolioFilter(new URLSearchParams("from=2026-08-31&to=2026-08-01"))).toThrow();
    expect(() => parsePortfolioFilter(new URLSearchParams("from=2026-08-01&to=2026-08-31&timeZone=Moon/Base"))).toThrow();
  });
});
