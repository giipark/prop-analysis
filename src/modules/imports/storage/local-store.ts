import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, open as openFile, rm } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve } from "node:path";
import { createPrivateStorageKey } from "./storage-key";
import { PrivateStorageError, type PrivateObjectStore, type PutPrivateObject, type StoredPrivateObject } from "./types";

export class LocalPrivateObjectStore implements PrivateObjectStore {
  private readonly root: string;

  constructor(root: string) {
    this.root = resolve(root);
  }

  private resolveKey(key: string): string {
    const path = resolve(this.root, ...key.split("/"));
    const child = relative(this.root, path);
    if (!child || child.startsWith("..") || isAbsolute(child)) {
      throw new PrivateStorageError("INVALID_OBJECT_KEY", "The private object key is invalid.");
    }
    return path;
  }

  async put(input: PutPrivateObject): Promise<StoredPrivateObject> {
    const key = createPrivateStorageKey(input.kind);
    const path = this.resolveKey(key);
    await mkdir(dirname(path), { recursive: true });
    const handle = await openFile(path, "wx", 0o600);
    const hash = createHash("sha256");
    let byteSize = 0;

    try {
      for await (const chunk of input.stream) {
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        byteSize += buffer.byteLength;
        if (input.maxBytes !== undefined && byteSize > input.maxBytes) {
          throw new PrivateStorageError("FILE_TOO_LARGE", "The upload exceeds the allowed byte size.");
        }
        hash.update(buffer);
        await handle.write(buffer);
      }
    } catch (error) {
      await handle.close();
      await rm(path, { force: true });
      throw error;
    }
    await handle.close();
    return { key, byteSize, sha256: hash.digest("hex") };
  }

  async open(key: string) {
    return createReadStream(this.resolveKey(key));
  }

  async delete(key: string): Promise<void> {
    await rm(this.resolveKey(key), { force: true });
  }
}
