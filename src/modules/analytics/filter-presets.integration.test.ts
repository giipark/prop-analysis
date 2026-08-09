import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  analyticsFilter, analyticsTestDb, analyticsUserId, closeAnalyticsTestDatabase, resetAnalyticsFixtures,
} from "./analytics-db.test-support";
import { deleteFilterPreset, listFilterPresets, saveFilterPreset } from "./filter-presets";

describe("filter presets", () => {
  beforeEach(resetAnalyticsFixtures);
  afterAll(closeAnalyticsTestDatabase);

  it("saves, replaces, lists, and deletes a normalized user preset", async () => {
    const saved = await saveFilterPreset(analyticsUserId, "  August Net  ", analyticsFilter, analyticsTestDb);
    await saveFilterPreset(analyticsUserId, "August Net", { ...analyticsFilter, pnlMode: "GROSS" }, analyticsTestDb);
    const rows = await listFilterPresets(analyticsUserId, analyticsTestDb);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ name: "August Net", filter: { pnlMode: "GROSS" } });
    await deleteFilterPreset(analyticsUserId, saved.id, analyticsTestDb);
    expect(await listFilterPresets(analyticsUserId, analyticsTestDb)).toHaveLength(0);
  });
});
