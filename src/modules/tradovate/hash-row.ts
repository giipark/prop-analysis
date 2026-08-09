import { createHash } from "node:crypto";

export function hashNormalizedRow(headers: string[], values: string[]): string {
  const normalized = headers.map((header, index) => [header, values[index]?.trim() ?? ""]);
  return createHash("sha256").update(JSON.stringify(normalized), "utf8").digest("hex");
}
