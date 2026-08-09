import { describe, expect, it, vi } from "vitest";
import { checkDatabase } from "@/modules/database/client";

vi.mock("@/modules/database/client", () => ({
  checkDatabase: vi.fn().mockResolvedValue(true),
}));

describe("GET /api/health", () => {
  it("reports application and database readiness", async () => {
    const { GET } = await import("./route");

    const response = await GET();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ status: "ok", database: "up" });
  });

  it("reports service unavailability when the database is down", async () => {
    vi.mocked(checkDatabase).mockResolvedValueOnce(false);
    const { GET } = await import("./route");

    const response = await GET();

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({ status: "unavailable", database: "down" });
  });
});
