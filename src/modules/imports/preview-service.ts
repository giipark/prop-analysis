import { eq } from "drizzle-orm";
import type { CsvInput } from "@/modules/tradovate/csv-input";
import { parseFillsCsv } from "@/modules/tradovate/parse-fills";
import { parsePerformanceCsv } from "@/modules/tradovate/parse-performance";
import { ImportParseError, type ImportIssue } from "@/modules/tradovate/types";
import { importFiles, imports, propAccounts, propFirms } from "@/modules/database/schema";
import { validateImportPair } from "./validate-pair";
import type { ImportPreview, ValidationResult } from "./preview-types";
import { LocalPrivateObjectStore } from "./storage/local-store";
import { PrivateStorageError, type PrivateObjectStore, type StoredPrivateObject } from "./storage/types";

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_ROWS = 500_000;
const PREVIEW_TTL_MS = 30 * 60 * 1_000;

export type PreviewCommand = {
  firmCode: string;
  performance: CsvInput;
  fills: CsvInput;
  manualAccountId?: string | null;
  createdByUserId: string;
};

type FirmRef = { id: string; code: string };
type AccountRef = { id: string; propFirmId: string; externalAccountId: string };

export type PreviewAuditInput = {
  firmId: string;
  propAccountId: string | null;
  createdByUserId: string;
  status: "PREVIEWED" | "FAILED";
  expiresAt: Date;
  files: Array<StoredPrivateObject & { kind: "PERFORMANCE" | "FILLS"; sourceDisplayName: string }>;
  validation: ValidationResult;
};

export interface PreviewRepository {
  findFirmByCode(code: string): Promise<FirmRef | null>;
  findAccountsByExternalId(externalId: string): Promise<AccountRef[]>;
  createAccount(input: { firmId: string; externalId: string; sourceLabel: string }): Promise<AccountRef>;
  saveAudit(input: PreviewAuditInput): Promise<string>;
}

export type PreviewDependencies = {
  store: PrivateObjectStore;
  repository: PreviewRepository;
  now: () => Date;
};

export type ImportPreviewDto = ImportPreview & {
  importId: string;
  expiresAt: string;
};

export class PreviewServiceError extends Error {
  constructor(public readonly code: string, public readonly status: number, message: string) {
    super(message);
    this.name = "PreviewServiceError";
  }
}

function appendError(validation: ValidationResult, error: ImportIssue) {
  validation.errors.push(error);
  validation.accepted = false;
}

function failedValidation(error: unknown): ValidationResult {
  const parserIssue = error instanceof ImportParseError ? error.issue : null;
  const storageIssue = error instanceof PrivateStorageError ? {
    code: error.code,
    fileType: "FILLS" as const,
    message: error.message,
  } : null;
  return {
    accepted: false,
    account: null,
    proposedRange: null,
    performance: [],
    fills: [],
    allocations: [],
    totals: {
      performanceRows: 0,
      fillRows: 0,
      contracts: "0.00000000",
      grossPnl: "0.00000000",
      allocatedCommission: "0.00000000",
      totalFillCommission: "0.00000000",
      netPnl: "0.00000000",
    },
    errors: [parserIssue ?? storageIssue ?? {
      code: "IMPORT_PREVIEW_FAILED",
      fileType: "FILLS",
      message: "The import preview could not be created.",
    }],
    warnings: [],
  };
}

function withManualAccount(command: PreviewCommand, validation: ValidationResult, pair: Parameters<typeof validateImportPair>[0]) {
  const manual = command.manualAccountId?.trim();
  if (!manual) return validation;
  if (validation.account !== null) {
    appendError(validation, {
      code: "MANUAL_ACCOUNT_NOT_ALLOWED",
      fileType: "FILLS",
      field: "manualAccountId",
      message: "A manual account cannot override a detected account.",
    });
    return validation;
  }
  for (const row of pair.fills.rows) {
    row.value.accountId = manual;
    row.value.accountLabel = manual;
  }
  return validateImportPair(pair);
}

async function defaultDependencies(): Promise<PreviewDependencies> {
  const [{ getDb }, { serverEnv }] = await Promise.all([
    import("@/modules/database/client"),
    import("@/modules/database/env"),
  ]);
  const repository: PreviewRepository = {
    async findFirmByCode(code) {
      const [firm] = await getDb().select({ id: propFirms.id, code: propFirms.code })
        .from(propFirms).where(eq(propFirms.code, code)).limit(1);
      return firm ?? null;
    },
    async findAccountsByExternalId(externalId) {
      return getDb().select({
        id: propAccounts.id,
        propFirmId: propAccounts.propFirmId,
        externalAccountId: propAccounts.externalAccountId,
      }).from(propAccounts).where(eq(propAccounts.externalAccountId, externalId));
    },
    async createAccount(input) {
      const [account] = await getDb().insert(propAccounts).values({
        propFirmId: input.firmId,
        externalAccountId: input.externalId,
        sourceLabel: input.sourceLabel,
      }).onConflictDoUpdate({
        target: [propAccounts.propFirmId, propAccounts.externalAccountId],
        set: { sourceLabel: input.sourceLabel, updatedAt: new Date() },
      }).returning({
        id: propAccounts.id,
        propFirmId: propAccounts.propFirmId,
        externalAccountId: propAccounts.externalAccountId,
      });
      return account;
    },
    async saveAudit(input) {
      return getDb().transaction(async (tx) => {
        const [created] = await tx.insert(imports).values({
          propFirmId: input.firmId,
          propAccountId: input.propAccountId,
          status: input.status,
          authoritativeFrom: input.validation.proposedRange?.from,
          authoritativeTo: input.validation.proposedRange?.to,
          performanceFileHash: input.files.find((file) => file.kind === "PERFORMANCE")?.sha256,
          fillsFileHash: input.files.find((file) => file.kind === "FILLS")?.sha256,
          performanceRowCount: input.validation.totals.performanceRows,
          fillRowCount: input.validation.totals.fillRows,
          warnings: input.validation.warnings,
          grossPnl: input.validation.totals.grossPnl,
          totalCommission: input.validation.totals.allocatedCommission,
          netPnl: input.validation.totals.netPnl,
          failureCode: input.validation.errors[0]?.code,
          correlationId: crypto.randomUUID(),
          createdByUserId: input.createdByUserId,
          previewExpiresAt: input.expiresAt,
        }).returning({ id: imports.id });
        await tx.insert(importFiles).values(input.files.map((file) => ({
          importId: created.id,
          kind: file.kind,
          objectKey: file.key,
          sourceDisplayName: file.sourceDisplayName,
          byteSize: file.byteSize,
          sha256: file.sha256,
        })));
        return created.id;
      });
    },
  };
  return { store: new LocalPrivateObjectStore(serverEnv.PRIVATE_UPLOAD_DIR), repository, now: () => new Date() };
}

export async function createImportPreview(
  command: PreviewCommand,
  dependencies?: PreviewDependencies,
): Promise<ImportPreviewDto> {
  const deps = dependencies ?? await defaultDependencies();
  const firm = await deps.repository.findFirmByCode(command.firmCode.trim().toUpperCase());
  if (!firm) throw new PreviewServiceError("UNKNOWN_PROP_FIRM", 400, "The selected prop firm is not supported.");

  const stored: PreviewAuditInput["files"] = [];
  let auditAttempted = false;
  try {
    for (const file of [
      { kind: "PERFORMANCE" as const, input: command.performance },
      { kind: "FILLS" as const, input: command.fills },
    ]) {
      const object = await deps.store.put({
        kind: file.kind,
        name: file.input.name,
        stream: file.input.stream(),
        maxBytes: MAX_FILE_BYTES,
      });
      stored.push({ ...object, kind: file.kind, sourceDisplayName: file.input.name });
    }

    const byKind = (kind: "PERFORMANCE" | "FILLS") => stored.find((file) => file.kind === kind)!;
    const performanceObject = byKind("PERFORMANCE");
    const fillsObject = byKind("FILLS");
    const [performanceStream, fillsStream] = await Promise.all([
      deps.store.open(performanceObject.key),
      deps.store.open(fillsObject.key),
    ]);
    const [performance, fills] = await Promise.all([
      parsePerformanceCsv({ name: command.performance.name, stream: () => performanceStream }),
      parseFillsCsv({ name: command.fills.name, stream: () => fillsStream }),
    ]);
    const pair = { performance, fills };
    const validation = withManualAccount(command, validateImportPair(pair), pair);
    if (performance.rows.length > MAX_ROWS || fills.rows.length > MAX_ROWS) {
      appendError(validation, {
        code: "ROW_LIMIT_EXCEEDED",
        fileType: performance.rows.length > MAX_ROWS ? "PERFORMANCE" : "FILLS",
        message: "A CSV file exceeds the allowed row count.",
      });
    }

    let propAccountId: string | null = null;
    if (validation.account) {
      const existing = await deps.repository.findAccountsByExternalId(validation.account.externalId);
      if (existing.some((account) => account.propFirmId !== firm.id)) {
        appendError(validation, {
          code: "ACCOUNT_FIRM_MAPPING_CONFLICT",
          fileType: "FILLS",
          field: "Account",
          message: "The detected account is already mapped to another prop firm.",
        });
      } else {
        propAccountId = existing.find((account) => account.propFirmId === firm.id)?.id ?? null;
        if (propAccountId === null && validation.accepted) {
          propAccountId = (await deps.repository.createAccount({
            firmId: firm.id,
            externalId: validation.account.externalId,
            sourceLabel: validation.account.label,
          })).id;
        }
      }
    }

    const expiresAt = new Date(deps.now().getTime() + PREVIEW_TTL_MS);
    auditAttempted = true;
    const importId = await deps.repository.saveAudit({
      firmId: firm.id,
      propAccountId,
      createdByUserId: command.createdByUserId,
      status: validation.accepted ? "PREVIEWED" : "FAILED",
      expiresAt,
      files: stored,
      validation,
    });
    return { ...validation, importId, expiresAt: expiresAt.toISOString() };
  } catch (error) {
    if (auditAttempted) {
      await Promise.all(stored.map((file) => deps.store.delete(file.key).catch(() => undefined)));
      throw error;
    }
    const validation = failedValidation(error);
    const expiresAt = new Date(deps.now().getTime() + PREVIEW_TTL_MS);
    try {
      auditAttempted = true;
      const importId = await deps.repository.saveAudit({
        firmId: firm.id,
        propAccountId: null,
        createdByUserId: command.createdByUserId,
        status: "FAILED",
        expiresAt,
        files: stored,
        validation,
      });
      return { ...validation, importId, expiresAt: expiresAt.toISOString() };
    } catch (auditError) {
      await Promise.all(stored.map((file) => deps.store.delete(file.key).catch(() => undefined)));
      throw auditError;
    }
  }
}
