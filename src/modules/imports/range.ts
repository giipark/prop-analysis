import type { ImportIssue } from "@/modules/tradovate/types";
import type { DateRange } from "./preview-types";

function isIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(+year, +month - 1, +day));
  return date.getUTCFullYear() === +year && date.getUTCMonth() === +month - 1 && date.getUTCDate() === +day;
}

export function deriveProposedRange(sourceDates: string[]): DateRange | null {
  if (sourceDates.length === 0) return null;
  if (sourceDates.some((date) => !isIsoDate(date))) throw new Error("Invalid source trade date.");
  const sorted = [...sourceDates].sort();
  return { from: sorted[0], to: sorted.at(-1)! };
}

export function validateConfirmedRange(range: DateRange, sourceDates: string[]): ImportIssue | null {
  const proposed = deriveProposedRange(sourceDates);
  if (!isIsoDate(range.from) || !isIsoDate(range.to) || range.from > range.to ||
      (proposed !== null && (range.from > proposed.from || range.to < proposed.to))) {
    return {
      code: "INVALID_CONFIRMED_RANGE",
      fileType: "FILLS",
      field: "authoritativeRange",
      message: "The confirmed range must include every imported source trade date.",
    };
  }
  return null;
}
