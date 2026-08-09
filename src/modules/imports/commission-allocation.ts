import Decimal from "decimal.js";
import type { CommissionAllocation } from "./preview-types";

export type CommissionFill = {
  fillId: string;
  quantity: string;
  commission: string;
};

export type CommissionLink = {
  performanceSourceKey: string;
  role: "BUY" | "SELL";
  matchedQuantity: string;
};

export function allocateFillCommission(
  fill: CommissionFill,
  links: CommissionLink[],
): CommissionAllocation[] {
  if (links.length === 0) return [];
  const quantity = new Decimal(fill.quantity);
  const linkedQuantity = Decimal.sum(...links.map((link) => new Decimal(link.matchedQuantity)));
  if (quantity.lte(0) || !linkedQuantity.equals(quantity)) {
    throw new Error(`Linked quantity does not reconcile for Fill ${fill.fillId}.`);
  }

  const commission = new Decimal(fill.commission);
  const ordered = [...links].sort((a, b) => a.performanceSourceKey.localeCompare(b.performanceSourceKey));
  let allocated = new Decimal(0);
  return ordered.map((link, index) => {
    const isLast = index === ordered.length - 1;
    const amount = isLast
      ? commission.minus(allocated)
      : commission.mul(link.matchedQuantity).div(quantity).toDecimalPlaces(8, Decimal.ROUND_DOWN);
    allocated = allocated.plus(amount);
    return {
      fillId: fill.fillId,
      performanceSourceKey: link.performanceSourceKey,
      role: link.role,
      matchedQuantity: new Decimal(link.matchedQuantity).toFixed(8),
      amount: amount.toFixed(8),
    };
  });
}
