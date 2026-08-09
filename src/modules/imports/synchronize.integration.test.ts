import { rm } from "node:fs/promises";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { fills, imports, performanceRecords } from "@/modules/database/schema";
import { synchronizeValidatedImport } from "./synchronize";
import { confirmImport } from "./repositories";
import {
  accountId,
  closeSyncTestDatabase,
  firstImportId,
  resetSyncTestData,
  secondImportId,
  seedOutsideRangeFill,
  stageConfirmableImport,
  syncTestDb,
  tradingSnapshot,
  validatedPair,
} from "./synchronize.test-support";

const directories: string[] = [];

describe("authoritative range synchronization", () => {
  beforeEach(resetSyncTestData);
  afterEach(async () => {
    await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
  });
  afterAll(closeSyncTestDatabase);

  it("inserts, updates, and recognizes unchanged source rows", async () => {
    const initial = validatedPair();
    const first = await syncTestDb.transaction((tx) => synchronizeValidatedImport(
      tx, firstImportId, accountId, { from: "2026-08-01", to: "2026-08-02" }, initial,
    ));
    expect(first).toMatchObject({ inserted: 3, updated: 0, unchanged: 0 });

    const corrected = validatedPair();
    corrected.performance[0].sourceHash = "corrected-performance-hash";
    corrected.performance[0].value.grossPnl = "25.00000000";
    const second = await syncTestDb.transaction((tx) => synchronizeValidatedImport(
      tx, secondImportId, accountId, { from: "2026-08-01", to: "2026-08-02" }, corrected,
    ));

    expect(second).toMatchObject({ inserted: 0, updated: 1, unchanged: 2 });
    const [record] = await syncTestDb.select({ grossPnl: performanceRecords.grossPnl }).from(performanceRecords);
    expect(record.grossPnl).toBe("25.00000000");
  });

  it("soft-inactivates missing rows only inside the confirmed range", async () => {
    const initial = validatedPair();
    await syncTestDb.transaction((tx) => synchronizeValidatedImport(
      tx, firstImportId, accountId, { from: "2026-08-01", to: "2026-08-02" }, initial,
    ));
    await seedOutsideRangeFill();

    const replacement = validatedPair();
    replacement.performance = [];
    replacement.allocations = [];
    replacement.fills = replacement.fills.slice(0, 1);
    const result = await syncTestDb.transaction((tx) => synchronizeValidatedImport(
      tx, secondImportId, accountId, { from: "2026-08-01", to: "2026-08-02" }, replacement,
    ));

    expect(result.inactivated).toBe(2);
    const [outside] = await syncTestDb.select({ active: fills.isActive }).from(fills)
      .where(and(eq(fills.propAccountId, accountId), eq(fills.fillId, "outside-fill")));
    expect(outside.active).toBe(true);
  });

  it("rolls back every analytical change when linkage persistence fails", async () => {
    const initial = validatedPair();
    await syncTestDb.transaction((tx) => synchronizeValidatedImport(
      tx, firstImportId, accountId, { from: "2026-08-01", to: "2026-08-02" }, initial,
    ));
    const before = await tradingSnapshot();
    const corrected = validatedPair();
    corrected.performance[0].sourceHash = "will-roll-back";

    await expect(syncTestDb.transaction((tx) => synchronizeValidatedImport(
      tx,
      secondImportId,
      accountId,
      { from: "2026-08-01", to: "2026-08-02" },
      corrected,
      { beforeLinkInsert: () => { throw new Error("injected link failure"); } },
    ))).rejects.toThrow("injected link failure");
    expect(await tradingSnapshot()).toEqual(before);
  });

  it("reopens staged files and records an exact duplicate as a no-op", async () => {
    const firstStage = await stageConfirmableImport(firstImportId);
    directories.push(firstStage.directory);
    const first = await confirmImport({
      importId: firstImportId,
      from: "2026-08-01",
      to: "2026-08-01",
      timeZone: "Asia/Seoul",
      confirmedByUserId: "admin-1",
    }, { db: syncTestDb, store: firstStage.store, now: () => new Date("2026-08-10T00:00:00.000Z") });
    expect(first.status).toBe("SUCCEEDED");

    const secondStage = await stageConfirmableImport(secondImportId);
    directories.push(secondStage.directory);
    const duplicate = await confirmImport({
      importId: secondImportId,
      from: "2026-08-01",
      to: "2026-08-01",
      timeZone: "Asia/Seoul",
      confirmedByUserId: "admin-1",
    }, { db: syncTestDb, store: secondStage.store, now: () => new Date("2026-08-10T00:00:00.000Z") });
    expect(duplicate).toMatchObject({ status: "DUPLICATE", counts: zeroCountsForTest() });
  });

  it("marks the audit failed outside the rolled-back transaction", async () => {
    const staged = await stageConfirmableImport(firstImportId);
    directories.push(staged.directory);
    await expect(confirmImport({
      importId: firstImportId,
      from: "2026-08-01",
      to: "2026-08-01",
      timeZone: "Asia/Seoul",
      confirmedByUserId: "admin-1",
    }, {
      db: syncTestDb,
      store: staged.store,
      now: () => new Date("2026-08-10T00:00:00.000Z"),
      hooks: { beforeLinkInsert: () => { throw new Error("injected link failure"); } },
    })).rejects.toMatchObject({ code: "IMPORT_TRANSACTION_FAILED" });
    expect(await tradingSnapshot()).toEqual({ fillRows: [], performanceRows: [] });
    const [audit] = await syncTestDb.select({ status: imports.status, failureCode: imports.failureCode })
      .from(imports).where(eq(imports.id, firstImportId));
    expect(audit).toEqual({ status: "FAILED", failureCode: "IMPORT_TRANSACTION_FAILED" });
  });
});

function zeroCountsForTest() {
  return { inserted: 0, updated: 0, unchanged: 0, inactivated: 0, reactivated: 0 };
}
