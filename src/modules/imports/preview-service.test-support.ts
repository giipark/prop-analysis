import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { vi } from "vitest";
import { LocalPrivateObjectStore } from "./storage/local-store";
import type { PreviewRepository } from "./preview-service";

export async function makePreviewDependencies() {
  const directory = await mkdtemp(join(tmpdir(), "prop-preview-"));
  const repository: PreviewRepository = {
    findFirmByCode: vi.fn().mockResolvedValue({ id: "firm-apex", code: "APEX" }),
    findAccountsByExternalId: vi.fn().mockResolvedValue([]),
    createAccount: vi.fn().mockResolvedValue({ id: "account-db-1", propFirmId: "firm-apex", externalAccountId: "account-1" }),
    saveAudit: vi.fn().mockResolvedValue("import-preview-1"),
  };
  return {
    directory,
    dependencies: {
      store: new LocalPrivateObjectStore(directory),
      repository,
      now: () => new Date("2026-08-10T00:00:00.000Z"),
    },
    repository,
  };
}
