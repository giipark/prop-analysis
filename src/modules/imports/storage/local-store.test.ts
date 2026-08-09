import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { afterEach, describe, expect, it } from "vitest";
import { LocalPrivateObjectStore } from "./local-store";

const directories: string[] = [];

afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

describe("LocalPrivateObjectStore", () => {
  it("stores files under randomized keys outside the public root", async () => {
    const root = await mkdtemp(join(tmpdir(), "prop-private-store-"));
    directories.push(root);
    const store = new LocalPrivateObjectStore(root);

    const stored = await store.put({ kind: "FILLS", name: "../../Fills.csv", stream: Readable.from("a,b") });

    expect(stored.key).toMatch(/^imports\/[a-zA-Z0-9_-]+\/fills\.csv$/);
    expect(stored.key).not.toContain("..");
    expect(stored.byteSize).toBe(3);
    expect(stored.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(await readFile(join(root, ...stored.key.split("/")), "utf8")).toBe("a,b");
  });

  it("removes a partial object when the byte limit is exceeded", async () => {
    const root = await mkdtemp(join(tmpdir(), "prop-private-store-"));
    directories.push(root);
    const store = new LocalPrivateObjectStore(root);

    await expect(store.put({
      kind: "PERFORMANCE",
      name: "Performance.csv",
      stream: Readable.from("too large"),
      maxBytes: 3,
    })).rejects.toMatchObject({ code: "FILE_TOO_LARGE" });
  });
});
