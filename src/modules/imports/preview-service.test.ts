import { rm } from "node:fs/promises";
import { afterEach, describe, expect, it } from "vitest";
import { csvFixture, csvText } from "@/test/factories/tradovate";
import { createImportPreview } from "./preview-service";
import { makePreviewDependencies } from "./preview-service.test-support";

const directories: string[] = [];
afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

describe("createImportPreview", () => {
  it("stages both files and persists an accepted non-mutating preview", async () => {
    const { directory, dependencies, repository } = await makePreviewDependencies();
    directories.push(directory);

    const result = await createImportPreview({
      firmCode: "APEX",
      performance: csvFixture("performance-small.csv"),
      fills: csvFixture("fills-small.csv"),
      createdByUserId: "admin-1",
    }, dependencies);

    expect(result).toMatchObject({
      importId: "import-preview-1",
      accepted: true,
      expiresAt: "2026-08-10T00:30:00.000Z",
      account: { externalId: "account-1", label: "PA-TEST-1" },
    });
    expect(repository.saveAudit).toHaveBeenCalledWith(expect.objectContaining({
      status: "PREVIEWED",
      files: [
        expect.objectContaining({ kind: "PERFORMANCE" }),
        expect.objectContaining({ kind: "FILLS" }),
      ],
    }));
  });

  it("persists a failed audit without exposing parser internals", async () => {
    const { directory, dependencies, repository } = await makePreviewDependencies();
    directories.push(directory);

    const result = await createImportPreview({
      firmCode: "APEX",
      performance: csvText("Performance.csv", "not,a,valid,header\n"),
      fills: csvFixture("fills-small.csv"),
      createdByUserId: "admin-1",
    }, dependencies);

    expect(result.accepted).toBe(false);
    expect(result.errors[0]).toMatchObject({ code: "MISSING_HEADER", fileType: "PERFORMANCE" });
    expect(repository.saveAudit).toHaveBeenCalledWith(expect.objectContaining({ status: "FAILED" }));
  });

  it("rejects a manual account override when an account was detected", async () => {
    const { directory, dependencies } = await makePreviewDependencies();
    directories.push(directory);

    const result = await createImportPreview({
      firmCode: "APEX",
      performance: csvFixture("performance-small.csv"),
      fills: csvFixture("fills-small.csv"),
      manualAccountId: "OTHER-ACCOUNT",
      createdByUserId: "admin-1",
    }, dependencies);

    expect(result.accepted).toBe(false);
    expect(result.errors).toContainEqual(expect.objectContaining({ code: "MANUAL_ACCOUNT_NOT_ALLOWED" }));
  });
});
