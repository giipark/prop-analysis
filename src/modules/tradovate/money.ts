import Decimal from "decimal.js";

export function parseAccountingDecimal(value: string): Decimal {
  let normalized = value.trim().replaceAll(",", "");
  if (!normalized) throw new Error("A decimal value is required.");

  let negative = false;
  if (normalized.startsWith("$(") && normalized.endsWith(")")) {
    negative = true;
    normalized = normalized.slice(2, -1);
  } else if (normalized.startsWith("(") && normalized.endsWith(")")) {
    negative = true;
    normalized = normalized.slice(1, -1);
  } else if (normalized.startsWith("$")) {
    normalized = normalized.slice(1);
  }

  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) {
    throw new Error("Invalid decimal value.");
  }

  const decimal = new Decimal(normalized);
  return negative ? decimal.negated() : decimal;
}

export function decimalStorage(value: string): string {
  const decimal = parseAccountingDecimal(value);
  if (decimal.decimalPlaces() > 8) throw new Error("Decimal precision exceeds eight places.");
  return decimal.toFixed(8);
}
