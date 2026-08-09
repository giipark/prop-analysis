// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";
import { adminSession } from "@/modules/auth/auth.test-support";
import { requireAdmin } from "@/modules/auth/require-admin";
import { exportFilteredRecords } from "@/modules/analytics/export-csv";

vi.mock("@/modules/auth/require-admin", () => ({ requireAdmin: vi.fn() }));
vi.mock("@/modules/analytics/export-csv", () => ({ exportFilteredRecords: vi.fn() }));

describe("GET /api/records/export", () => {
  beforeEach(() => vi.clearAllMocks());

  it("requires an administrator", async () => {
    vi.mocked(requireAdmin).mockRejectedValue({ status: 401 });
    const { GET } = await import("./route");
    expect((await GET(new Request("http://localhost/api/records/export"))).status).toBe(401);
  });

  it("returns a private UTF-8 CSV download", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(adminSession as never);
    vi.mocked(exportFilteredRecords).mockResolvedValue("\uFEFFA,B\r\n1,2\r\n");
    const { GET } = await import("./route");
    const response = await GET(new Request("http://localhost/api/records/export?from=2026-08-01&to=2026-08-31"));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/csv");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("keeps trade direction separate from sort direction", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(adminSession as never);
    vi.mocked(exportFilteredRecords).mockResolvedValue("\uFEFF");
    const { GET } = await import("./route");
    const response = await GET(new Request(
      "http://localhost/api/records/export?from=2026-08-01&to=2026-08-31&direction=LONG&sort=pnl&sortDirection=asc",
    ));
    expect(response.status).toBe(200);
    expect(exportFilteredRecords).toHaveBeenCalledWith(
      expect.objectContaining({ directions: ["LONG"] }),
      expect.objectContaining({ sort: { field: "PNL", direction: "ASC" } }),
    );
  });
});
