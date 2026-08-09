import { and, eq, inArray, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@/modules/database/schema";
import {
  importFiles,
  imports,
  propAccounts,
} from "@/modules/database/schema";
import { parseFillsCsv } from "@/modules/tradovate/parse-fills";
import { parsePerformanceCsv } from "@/modules/tradovate/parse-performance";
import { ImportParseError } from "@/modules/tradovate/types";
import { findExactDuplicateImport } from "./duplicate";
import { validateConfirmedRange } from "./range";
import { LocalPrivateObjectStore } from "./storage/local-store";
import type { PrivateObjectStore } from "./storage/types";
import { synchronizeValidatedImport, type SyncCounts, type SynchronizeHooks } from "./synchronize";
import { validateImportPair } from "./validate-pair";

type Database = NodePgDatabase<typeof schema>;

export type ConfirmImportCommand = {
  importId: string;
  from: string;
  to: string;
  timeZone: string;
  confirmedByUserId: string;
};

export type ImportResultDto = {
  importId: string;
  status: "SUCCEEDED" | "DUPLICATE";
  counts: SyncCounts;
  totals?: {
    grossPnl: string;
    allocatedCommission: string;
    netPnl: string;
  };
  duplicateOfImportId?: string;
};

export type ConfirmDependencies = {
  db: Database;
  store: PrivateObjectStore;
  now: () => Date;
  hooks?: SynchronizeHooks;
};

export class ImportConfirmationError extends Error {
  constructor(public readonly code: string, public readonly status: number, message: string) {
    super(message);
    this.name = "ImportConfirmationError";
  }
}

const zeroCounts = (): SyncCounts => ({ inserted: 0, updated: 0, unchanged: 0, inactivated: 0, reactivated: 0 });

async function defaultDependencies(): Promise<ConfirmDependencies> {
  const [{ getDb }, { serverEnv }] = await Promise.all([
    import("@/modules/database/client"),
    import("@/modules/database/env"),
  ]);
  return { db: getDb(), store: new LocalPrivateObjectStore(serverEnv.PRIVATE_UPLOAD_DIR), now: () => new Date() };
}

async function markFailed(db: Database, importId: string, code: string) {
  await db.update(imports).set({
    status: "FAILED",
    failureCode: code,
    completedAt: new Date(),
    updatedAt: new Date(),
  }).where(and(eq(imports.id, importId), inArray(imports.status, ["PREVIEWED", "PROCESSING"])));
}

function validTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format();
    return true;
  } catch {
    return false;
  }
}

export async function confirmImport(
  command: ConfirmImportCommand,
  dependencies?: ConfirmDependencies,
): Promise<ImportResultDto> {
  const deps = dependencies ?? await defaultDependencies();
  if (!validTimeZone(command.timeZone)) {
    throw new ImportConfirmationError("INVALID_TIME_ZONE", 400, "The requested time zone is invalid.");
  }

  const [preview] = await deps.db.select().from(imports).where(eq(imports.id, command.importId)).limit(1);
  if (!preview) throw new ImportConfirmationError("IMPORT_NOT_FOUND", 404, "The import was not found.");
  if (preview.status !== "PREVIEWED") {
    throw new ImportConfirmationError("IMPORT_NOT_CONFIRMABLE", 409, "The import cannot be confirmed in its current state.");
  }
  if (!preview.previewExpiresAt || preview.previewExpiresAt <= deps.now()) {
    await deps.db.update(imports).set({ status: "EXPIRED", completedAt: deps.now(), updatedAt: deps.now() })
      .where(eq(imports.id, command.importId));
    throw new ImportConfirmationError("IMPORT_EXPIRED", 410, "The import preview has expired.");
  }
  if (!preview.propAccountId) {
    await markFailed(deps.db, command.importId, "ACCOUNT_NOT_RESOLVED");
    throw new ImportConfirmationError("ACCOUNT_NOT_RESOLVED", 422, "The import account was not resolved.");
  }

  const [account] = await deps.db.select().from(propAccounts).where(eq(propAccounts.id, preview.propAccountId)).limit(1);
  const files = await deps.db.select().from(importFiles).where(eq(importFiles.importId, command.importId));
  const performanceFile = files.find((file) => file.kind === "PERFORMANCE");
  const fillsFile = files.find((file) => file.kind === "FILLS");
  if (!account || !performanceFile || !fillsFile) {
    await markFailed(deps.db, command.importId, "INCOMPLETE_STAGED_IMPORT");
    throw new ImportConfirmationError("INCOMPLETE_STAGED_IMPORT", 422, "The staged import is incomplete.");
  }

  let validation;
  try {
    const [performanceStream, fillsStream] = await Promise.all([
      deps.store.open(performanceFile.objectKey),
      deps.store.open(fillsFile.objectKey),
    ]);
    const [performance, fillsResult] = await Promise.all([
      parsePerformanceCsv({ name: performanceFile.sourceDisplayName, stream: () => performanceStream }),
      parseFillsCsv({ name: fillsFile.sourceDisplayName, stream: () => fillsStream }),
    ]);
    const hasDetectedAccount = fillsResult.rows.some((row) => row.value.accountId || row.value.accountLabel);
    if (!hasDetectedAccount) {
      for (const row of fillsResult.rows) {
        row.value.accountId = account.externalAccountId;
        row.value.accountLabel = account.sourceLabel;
      }
    }
    validation = validateImportPair({ performance, fills: fillsResult });
    if (!validation.accepted || validation.account?.externalId !== account.externalAccountId) {
      throw new ImportConfirmationError("IMPORT_REVALIDATION_FAILED", 422, "The staged files failed server-side revalidation.");
    }
    const rangeError = validateConfirmedRange(
      { from: command.from, to: command.to },
      [
        ...validation.fills.map((row) => row.value.sourceTradeDate),
        ...validation.performance.map((row) => row.value.sourceTradeDate),
      ],
    );
    if (rangeError) throw new ImportConfirmationError(rangeError.code, 422, rangeError.message);
  } catch (error) {
    const code = error instanceof ImportConfirmationError
      ? error.code
      : error instanceof ImportParseError ? error.issue.code : "IMPORT_REVALIDATION_FAILED";
    await markFailed(deps.db, command.importId, code);
    if (error instanceof ImportConfirmationError) throw error;
    throw new ImportConfirmationError(code, 422, "The staged files failed server-side revalidation.");
  }

  try {
    return await deps.db.transaction(async (tx) => {
      await tx.execute(sql`select id from imports where id = ${command.importId} for update`);
      const [locked] = await tx.select().from(imports).where(eq(imports.id, command.importId)).limit(1);
      if (!locked || locked.status !== "PREVIEWED") {
        throw new ImportConfirmationError("IMPORT_NOT_CONFIRMABLE", 409, "The import cannot be confirmed in its current state.");
      }
      if (!locked.previewExpiresAt || locked.previewExpiresAt <= deps.now()) {
        throw new ImportConfirmationError("IMPORT_EXPIRED", 410, "The import preview has expired.");
      }
      await tx.execute(sql`select id from prop_accounts where id = ${account.id} for update`);

      if (locked.performanceFileHash && locked.fillsFileHash) {
        const duplicate = await findExactDuplicateImport(tx, {
          importId: locked.id,
          propAccountId: account.id,
          performanceFileHash: locked.performanceFileHash,
          fillsFileHash: locked.fillsFileHash,
        });
        if (duplicate) {
          await tx.update(imports).set({
            status: "DUPLICATE",
            duplicateOfImportId: duplicate.id,
            propAccountId: account.id,
            authoritativeFrom: command.from,
            authoritativeTo: command.to,
            resultCounts: zeroCounts(),
            completedAt: deps.now(),
            updatedAt: deps.now(),
          }).where(eq(imports.id, locked.id));
          return { importId: locked.id, status: "DUPLICATE" as const, counts: zeroCounts(), duplicateOfImportId: duplicate.id };
        }
      }

      await tx.update(imports).set({ status: "PROCESSING", startedAt: deps.now(), updatedAt: deps.now() })
        .where(eq(imports.id, locked.id));
      await tx.update(propAccounts).set({ sourceLabel: validation.account!.label, updatedAt: deps.now() })
        .where(eq(propAccounts.id, account.id));
      const counts = await synchronizeValidatedImport(
        tx,
        locked.id,
        account.id,
        { from: command.from, to: command.to },
        validation,
        deps.hooks,
      );
      await tx.update(imports).set({
        status: "SUCCEEDED",
        propAccountId: account.id,
        authoritativeFrom: command.from,
        authoritativeTo: command.to,
        resultCounts: counts,
        grossPnl: validation.totals.grossPnl,
        totalCommission: validation.totals.allocatedCommission,
        netPnl: validation.totals.netPnl,
        completedAt: deps.now(),
        updatedAt: deps.now(),
      }).where(eq(imports.id, locked.id));
      return {
        importId: locked.id,
        status: "SUCCEEDED" as const,
        counts,
        totals: {
          grossPnl: validation.totals.grossPnl,
          allocatedCommission: validation.totals.allocatedCommission,
          netPnl: validation.totals.netPnl,
        },
      };
    });
  } catch (error) {
    if (error instanceof ImportConfirmationError && [409, 410].includes(error.status)) throw error;
    await markFailed(deps.db, command.importId, "IMPORT_TRANSACTION_FAILED");
    throw new ImportConfirmationError("IMPORT_TRANSACTION_FAILED", 500, "The import transaction failed.");
  }
}
