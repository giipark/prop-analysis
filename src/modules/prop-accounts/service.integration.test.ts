import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { listPropAccounts } from "./queries";
import { setAccountStatus, updateAccountAlias } from "./service";
import {
  accountFixtureId,
  accountTestDb,
  closeAccountTestDatabase,
  countPerformanceRecords,
  resetAccountFixtures,
} from "./service.test-support";

describe("prop account services", () => {
  beforeEach(resetAccountFixtures);
  afterAll(closeAccountTestDatabase);

  it("closed accounts are excluded by default but keep their data", async () => {
    await setAccountStatus(accountFixtureId, "CLOSED", accountTestDb);
    expect(await listPropAccounts({ includeClosed: false }, accountTestDb))
      .not.toContainEqual(expect.objectContaining({ id: accountFixtureId }));
    expect(await countPerformanceRecords(accountFixtureId)).toBeGreaterThan(0);
  });

  it("trims aliases and allows null to restore the source label", async () => {
    await updateAccountAlias(accountFixtureId, "  Main Apex  ", accountTestDb);
    expect(await listPropAccounts({ includeClosed: true }, accountTestDb))
      .toContainEqual(expect.objectContaining({ id: accountFixtureId, alias: "Main Apex", displayLabel: "Main Apex" }));
    await updateAccountAlias(accountFixtureId, null, accountTestDb);
    expect(await listPropAccounts({ includeClosed: true }, accountTestDb))
      .toContainEqual(expect.objectContaining({ id: accountFixtureId, alias: null, displayLabel: "Source Account" }));
  });
});
