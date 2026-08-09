function validDate(date: Date): Date {
  if (Number.isNaN(date.getTime())) throw new Error("Invalid timestamp.");
  return date;
}

export function parseUtcTimestamp(value: string): Date {
  const source = value.trim();
  if (!/(?:Z|[+-]\d{2}:?\d{2})$/i.test(source)) throw new Error("UTC offset is required.");
  return validDate(new Date(source));
}

export function parsePerformanceTimestamp(value: string): Date {
  const match = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) throw new Error("Invalid Performance timestamp.");
  const [, month, day, year, hour, minute, second] = match;
  const date = new Date(Date.UTC(+year, +month - 1, +day, +hour, +minute, +second));
  if (
    date.getUTCFullYear() !== +year ||
    date.getUTCMonth() !== +month - 1 ||
    date.getUTCDate() !== +day ||
    date.getUTCHours() !== +hour ||
    date.getUTCMinutes() !== +minute ||
    date.getUTCSeconds() !== +second
  ) throw new Error("Invalid Performance timestamp.");
  return date;
}

export function parseDurationMs(value: string): number | null {
  const source = value.trim();
  if (!source) return null;
  const match = /^(?:(\d+)min\s*)?(?:(\d+)sec)?$/.exec(source);
  if (!match || (!match[1] && !match[2])) throw new Error("Invalid duration.");
  return ((Number(match[1] ?? 0) * 60) + Number(match[2] ?? 0)) * 1_000;
}
