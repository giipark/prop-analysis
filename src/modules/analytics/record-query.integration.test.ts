import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  analyticsFilter, analyticsTestDb, closeAnalyticsTestDatabase, resetAnalyticsFixtures,
} from "./analytics-db.test-support";
import { listPerformanceRecords, sortByExitDesc } from "./record-query";

describe("performance record query", () => {
  beforeEach(resetAnalyticsFixtures);
  afterAll(closeAnalyticsTestDatabase);

  it("uses a stable id tie-breaker for cursor pagination", async () => {
    const first = await listPerformanceRecords(analyticsFilter, { cursor: null, limit: 2 }, sortByExitDesc, analyticsTestDb);
    const second = await listPerformanceRecords(analyticsFilter, { cursor: first.nextCursor, limit: 2 }, sortByExitDesc, analyticsTestDb);
    const firstIds = new Set(first.items.map((item) => item.id));
    expect(second.items.filter((item) => firstIds.has(item.id))).toHaveLength(0);
    expect([...first.items, ...second.items]).toHaveLength(3);
  });
});
