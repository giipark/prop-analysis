import { and, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@/modules/database/schema";
import { importFiles } from "@/modules/database/schema";
import { createPrivateObjectStore } from "./storage";
import type { PrivateObjectKind, PrivateObjectStore } from "./storage/types";

type Database = NodePgDatabase<typeof schema>;
type Dependencies = { db: Database; store: PrivateObjectStore };

export class ImportFileDownloadError extends Error {
  constructor(public readonly code: string, public readonly status: number, message: string) {
    super(message);
    this.name = "ImportFileDownloadError";
  }
}

async function defaultDependencies(): Promise<Dependencies> {
  const [{ getDb }, { serverEnv }] = await Promise.all([
    import("@/modules/database/client"), import("@/modules/database/env"),
  ]);
  return { db: getDb(), store: createPrivateObjectStore(serverEnv) };
}

export async function openImportFile(
  importId: string,
  kind: PrivateObjectKind,
  dependencies?: Dependencies,
) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(importId)) {
    throw new ImportFileDownloadError("INVALID_IMPORT_ID", 400, "The import ID is invalid.");
  }
  const deps = dependencies ?? await defaultDependencies();
  const [file] = await deps.db.select({
    objectKey: importFiles.objectKey,
    byteSize: importFiles.byteSize,
  }).from(importFiles).where(and(eq(importFiles.importId, importId), eq(importFiles.kind, kind))).limit(1);
  if (!file) throw new ImportFileDownloadError("IMPORT_FILE_NOT_FOUND", 404, "The import file was not found.");
  return { stream: await deps.store.open(file.objectKey), byteSize: file.byteSize };
}
