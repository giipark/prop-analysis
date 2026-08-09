// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";
import { adminSession } from "@/modules/auth/auth.test-support";
import { requireAdmin } from "@/modules/auth/require-admin";
import { confirmImport } from "@/modules/imports/repositories";

vi.mock("@/modules/auth/require-admin", () => ({ requireAdmin: vi.fn() }));
vi.mock("@/modules/imports/repositories", () => ({ confirmImport: vi.fn() }));

const request = () => new Request("http://localhost/api/imports/import-1/confirm", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ from: "2026-08-01", to: "2026-08-31", timeZone: "Asia/Seoul" }),
});
const context = { params: Promise.resolve({ importId: "import-1" }) };

describe("POST /api/imports/[importId]/confirm", () => {
  beforeEach(() => vi.clearAllMocks());

  it("requires an administrator", async () => {
    vi.mocked(requireAdmin).mockRejectedValue({ status: 401 });
    const { POST } = await import("./route");
    expect((await POST(request(), context)).status).toBe(401);
  });

  it("confirms the server-side import by opaque ID and range", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(adminSession as never);
    vi.mocked(confirmImport).mockResolvedValue({
      importId: "import-1",
      status: "SUCCEEDED",
      counts: { inserted: 3, updated: 0, unchanged: 0, inactivated: 0, reactivated: 0 },
    } as never);
    const { POST } = await import("./route");

    const response = await POST(request(), context);

    expect(response.status).toBe(200);
    expect(confirmImport).toHaveBeenCalledWith({
      importId: "import-1",
      from: "2026-08-01",
      to: "2026-08-31",
      timeZone: "Asia/Seoul",
      confirmedByUserId: "user-admin-1",
    });
  });
});
