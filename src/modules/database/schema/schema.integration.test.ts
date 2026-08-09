import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { seedPropFirms } from "../seed-prop-firms";
import { imports, propAccounts, propFirms } from "./index";
import {
  closeSchemaTestDatabase,
  db,
  insertFill,
  resetSchemaTestData,
  sampleFill,
} from "./schema.test-support";

describe("trading domain schema", () => {
  beforeEach(resetSchemaTestData);
  afterAll(closeSchemaTestDatabase);

  it("seeds exactly the approved firms", async () => {
    await seedPropFirms(db);

    const rows = await db.select({ code: propFirms.code }).from(propFirms);

    expect(rows.map((row) => row.code).sort()).toEqual(
      ["APEX", "LIFEUP", "LUCID", "TRADEIFY", "TPT", "LEGENDS_TRADING", "TRADEDAY"].sort(),
    );
  });

  it("rejects a duplicate fill source key", async () => {
    await seedPropFirms(db);
    const [firm] = await db.select({ id: propFirms.id }).from(propFirms).where(eq(propFirms.code, "APEX"));
    await db.insert(propAccounts).values({
      id: sampleFill.propAccountId,
      propFirmId: firm.id,
      externalAccountId: "test-account-1",
      sourceLabel: "Test Account",
    });
    await db.insert(imports).values({
      id: sampleFill.firstImportId,
      propFirmId: firm.id,
      propAccountId: sampleFill.propAccountId,
      status: "SUCCEEDED",
      correlationId: "schema-test-import",
    });

    await insertFill(db, sampleFill);

    await expect(insertFill(db, sampleFill)).rejects.toThrow();
  });
});
