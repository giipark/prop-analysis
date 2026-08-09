import { eq, inArray, type ExtractTablesWithRelations } from "drizzle-orm";
import type { NodePgQueryResultHKT } from "drizzle-orm/node-postgres";
import type { PgTransaction } from "drizzle-orm/pg-core";
import type * as schema from "@/modules/database/schema";
import {
  fills,
  performanceFillLinks,
  performanceRecords,
} from "@/modules/database/schema";
import type { DateRange, ValidationResult } from "./preview-types";

export type ImportTransaction = PgTransaction<
  NodePgQueryResultHKT,
  typeof schema,
  ExtractTablesWithRelations<typeof schema>
>;

export type SyncCounts = {
  inserted: number;
  updated: number;
  unchanged: number;
  inactivated: number;
  reactivated: number;
};

export type SynchronizeHooks = {
  beforeLinkInsert?: () => void;
};

function inRange(sourceDate: string, range: DateRange): boolean {
  return sourceDate >= range.from && sourceDate <= range.to;
}

function performanceKey(buyFillId: string, sellFillId: string): string {
  return `${buyFillId}\u0000${sellFillId}`;
}

export async function synchronizeValidatedImport(
  tx: ImportTransaction,
  importId: string,
  propAccountId: string,
  range: DateRange,
  data: ValidationResult,
  hooks: SynchronizeHooks = {},
): Promise<SyncCounts> {
  if (data.errors.length > 0) throw new Error("Validated import contains blocking errors.");
  if (data.fills.some((row) => !inRange(row.value.sourceTradeDate, range)) ||
      data.performance.some((row) => !inRange(row.value.sourceTradeDate, range))) {
    throw new Error("Confirmed range does not cover imported rows.");
  }

  const counts: SyncCounts = { inserted: 0, updated: 0, unchanged: 0, inactivated: 0, reactivated: 0 };
  const existingFills = await tx.select().from(fills).where(eq(fills.propAccountId, propAccountId));
  const fillBySource = new Map(existingFills.map((row) => [row.fillId, row]));
  const incomingFillIds = new Set(data.fills.map((row) => row.value.fillId));
  const changedFillIds = new Set<string>();

  for (const row of data.fills) {
    const value = row.value;
    const existing = fillBySource.get(value.fillId);
    const persisted = {
      propAccountId,
      fillId: value.fillId,
      orderId: value.orderId,
      contractId: value.contractId,
      timestampUtc: value.timestampUtc,
      sourceTradeDate: value.sourceTradeDate,
      action: value.action,
      quantity: value.quantity,
      price: value.price,
      contract: value.contract,
      product: value.product,
      symbol: value.symbol,
      commission: value.commission,
      sourceRowNumber: row.rowNumber,
      sourceHash: row.sourceHash,
      latestImportId: importId,
      supersededByImportId: null,
      isActive: true,
      updatedAt: new Date(),
    };
    if (!existing) {
      const [inserted] = await tx.insert(fills).values({ ...persisted, firstImportId: importId }).returning();
      fillBySource.set(value.fillId, inserted);
      changedFillIds.add(value.fillId);
      counts.inserted += 1;
    } else {
      if (!inRange(existing.sourceTradeDate, range)) {
        throw new Error("An existing Fill source key is outside the confirmed range.");
      }
      const reactivated = !existing.isActive;
      const changed = existing.sourceHash !== row.sourceHash;
      if (reactivated || changed) {
        const [updated] = await tx.update(fills).set(persisted).where(eq(fills.id, existing.id)).returning();
        fillBySource.set(value.fillId, updated);
        changedFillIds.add(value.fillId);
        if (reactivated) counts.reactivated += 1;
        else counts.updated += 1;
      } else {
        await tx.update(fills).set({ latestImportId: importId, updatedAt: new Date() })
          .where(eq(fills.id, existing.id));
        counts.unchanged += 1;
      }
    }
  }

  for (const existing of existingFills) {
    if (existing.isActive && inRange(existing.sourceTradeDate, range) && !incomingFillIds.has(existing.fillId)) {
      await tx.update(fills).set({
        isActive: false,
        supersededByImportId: importId,
        latestImportId: importId,
        updatedAt: new Date(),
      }).where(eq(fills.id, existing.id));
      counts.inactivated += 1;
    }
  }

  const existingPerformance = await tx.select().from(performanceRecords)
    .where(eq(performanceRecords.propAccountId, propAccountId));
  const performanceBySource = new Map(existingPerformance.map((row) => [performanceKey(row.buyFillId, row.sellFillId), row]));
  const incomingPerformanceKeys = new Set(data.performance.map((row) => performanceKey(row.value.buyFillId, row.value.sellFillId)));
  const affectedPerformanceKeys = new Set<string>();

  for (const row of data.performance) {
    const value = row.value;
    const key = performanceKey(value.buyFillId, value.sellFillId);
    const existing = performanceBySource.get(key);
    const persisted = {
      propAccountId,
      buyFillId: value.buyFillId,
      sellFillId: value.sellFillId,
      symbol: value.symbol,
      priceFormat: value.priceFormat,
      priceFormatType: value.priceFormatType,
      tickSize: value.tickSize,
      quantity: value.quantity,
      buyPrice: value.buyPrice,
      sellPrice: value.sellPrice,
      grossPnl: value.grossPnl,
      boughtAtUtc: value.boughtAtUtc,
      soldAtUtc: value.soldAtUtc,
      entryAtUtc: value.entryAtUtc,
      exitAtUtc: value.exitAtUtc,
      sourceTradeDate: value.sourceTradeDate,
      direction: value.direction,
      durationMs: value.durationMs,
      sourceRowNumber: row.rowNumber,
      sourceHash: row.sourceHash,
      latestImportId: importId,
      supersededByImportId: null,
      isActive: true,
      updatedAt: new Date(),
    };
    if (!existing) {
      const [inserted] = await tx.insert(performanceRecords).values({ ...persisted, firstImportId: importId }).returning();
      performanceBySource.set(key, inserted);
      affectedPerformanceKeys.add(key);
      counts.inserted += 1;
    } else {
      if (!inRange(existing.sourceTradeDate, range)) {
        throw new Error("An existing Performance source key is outside the confirmed range.");
      }
      const reactivated = !existing.isActive;
      const changed = existing.sourceHash !== row.sourceHash ||
        changedFillIds.has(value.buyFillId) || changedFillIds.has(value.sellFillId);
      if (reactivated || changed) {
        const [updated] = await tx.update(performanceRecords).set(persisted)
          .where(eq(performanceRecords.id, existing.id)).returning();
        performanceBySource.set(key, updated);
        affectedPerformanceKeys.add(key);
        if (reactivated) counts.reactivated += 1;
        else counts.updated += 1;
      } else {
        await tx.update(performanceRecords).set({ latestImportId: importId, updatedAt: new Date() })
          .where(eq(performanceRecords.id, existing.id));
        counts.unchanged += 1;
      }
    }
  }

  for (const existing of existingPerformance) {
    const key = performanceKey(existing.buyFillId, existing.sellFillId);
    if (existing.isActive && inRange(existing.sourceTradeDate, range) && !incomingPerformanceKeys.has(key)) {
      await tx.update(performanceRecords).set({
        isActive: false,
        supersededByImportId: importId,
        latestImportId: importId,
        updatedAt: new Date(),
      }).where(eq(performanceRecords.id, existing.id));
      counts.inactivated += 1;
    }
  }

  const allocationByKey = new Map(data.allocations.map((allocation) => [
    `${allocation.performanceSourceKey}\u0000${allocation.fillId}\u0000${allocation.role}`,
    allocation,
  ]));
  if (affectedPerformanceKeys.size > 0) hooks.beforeLinkInsert?.();
  for (const key of affectedPerformanceKeys) {
    const performance = performanceBySource.get(key)!;
    await tx.delete(performanceFillLinks).where(eq(performanceFillLinks.performanceRecordId, performance.id));
    const values = (["BUY", "SELL"] as const).map((role) => {
      const sourceFillId = role === "BUY" ? performance.buyFillId : performance.sellFillId;
      const fill = fillBySource.get(sourceFillId);
      const allocation = allocationByKey.get(`${key}\u0000${sourceFillId}\u0000${role}`);
      if (!fill || !allocation) throw new Error("Validated Fill linkage is incomplete.");
      return {
        performanceRecordId: performance.id,
        fillId: fill.id,
        role,
        matchedQuantity: allocation.matchedQuantity,
        allocatedCommission: allocation.amount,
        importId,
      };
    });
    await tx.insert(performanceFillLinks).values(values);
  }

  const activePerformance = data.performance.map((row) => performanceBySource.get(
    performanceKey(row.value.buyFillId, row.value.sellFillId),
  )!).filter(Boolean);
  if (activePerformance.length > 0) {
    const persistedLinks = await tx.select().from(performanceFillLinks).where(inArray(
      performanceFillLinks.performanceRecordId,
      activePerformance.map((row) => row.id),
    ));
    const performanceKeyById = new Map(activePerformance.map((row) => [row.id, performanceKey(row.buyFillId, row.sellFillId)]));
    const fillSourceById = new Map([...fillBySource.values()].map((row) => [row.id, row.fillId]));
    const actual = persistedLinks.map((link) => [
      performanceKeyById.get(link.performanceRecordId),
      fillSourceById.get(link.fillId),
      link.role,
      link.matchedQuantity,
      link.allocatedCommission,
    ].join("|")).sort();
    const expected = data.allocations.map((allocation) => [
      allocation.performanceSourceKey,
      allocation.fillId,
      allocation.role,
      allocation.matchedQuantity,
      allocation.amount,
    ].join("|")).sort();
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error("Persisted commission allocation does not reconcile.");
    }
  }

  return counts;
}
