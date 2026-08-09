import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  accountTestDb,
  closeAccountTestDatabase,
  importFixtureId,
  resetAccountFixtures,
} from "@/modules/prop-accounts/service.test-support";
import { getImportDetail, listImports } from "./history-queries";

describe("import history queries", () => {
  beforeEach(resetAccountFixtures);
  afterAll(closeAccountTestDatabase);

  it("returns auditable ranges, totals, warnings, and result counts", async () => {
    const rows = await listImports({}, accountTestDb);
    expect(rows[0]).toMatchObject({
      id: importFixtureId,
      status: "SUCCEEDED",
      firmName: "APEX",
      accountLabel: "Source Account",
      authoritativeFrom: "2026-08-01",
      authoritativeTo: "2026-08-31",
      netPnl: "18.00000000",
    });
    await expect(getImportDetail(importFixtureId, accountTestDb)).resolves.toMatchObject({
      resultCounts: { inserted: 3, updated: 0 },
      warnings: [{ code: "MISSING_OPTIONAL_DURATION" }],
      correlationId: "account-history-fixture",
    });
  });
});
