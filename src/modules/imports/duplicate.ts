import { and, eq, ne } from "drizzle-orm";
import { imports } from "@/modules/database/schema";
import type { ImportTransaction } from "./synchronize";

export async function findExactDuplicateImport(
  tx: ImportTransaction,
  input: {
    importId: string;
    propAccountId: string;
    performanceFileHash: string;
    fillsFileHash: string;
  },
) {
  const [duplicate] = await tx.select({ id: imports.id }).from(imports).where(and(
    eq(imports.propAccountId, input.propAccountId),
    eq(imports.performanceFileHash, input.performanceFileHash),
    eq(imports.fillsFileHash, input.fillsFileHash),
    eq(imports.status, "SUCCEEDED"),
    ne(imports.id, input.importId),
  )).limit(1);
  return duplicate ?? null;
}
