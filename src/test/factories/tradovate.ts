import { createReadStream } from "node:fs";
import { resolve } from "node:path";
import { Readable } from "node:stream";
import type { CsvInput } from "@/modules/tradovate/csv-input";

export function csvFixture(name: "performance-small.csv" | "fills-small.csv"): CsvInput {
  const path = resolve(process.cwd(), "src", "test", "fixtures", name);
  return { name, stream: () => createReadStream(path) };
}

export function csvText(name: string, content: string): CsvInput {
  return { name, stream: () => Readable.from([content]) };
}
