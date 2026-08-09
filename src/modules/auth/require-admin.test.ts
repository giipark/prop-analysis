import { beforeEach, describe, expect, it, vi } from "vitest";
import { adminSession, userSession } from "./auth.test-support";
import { auth } from "./server";
import { requireAdmin } from "./require-admin";

vi.mock("./server", () => ({
  auth: {
    api: {
      getSession: vi.fn(),
    },
  },
}));

describe("requireAdmin", () => {
  beforeEach(() => {
    vi.mocked(auth.api.getSession).mockReset();
  });

  it("rejects a missing session", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(null as never);

    await expect(requireAdmin(new Headers())).rejects.toMatchObject({ status: 401 });
  });

  it("rejects an authenticated user without the administrator role", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(userSession as never);

    await expect(requireAdmin(new Headers())).rejects.toMatchObject({ status: 403 });
  });

  it("accepts the configured administrator", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(adminSession as never);

    await expect(requireAdmin(new Headers())).resolves.toEqual(adminSession);
  });
});
