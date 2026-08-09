import type { Readable } from "node:stream";

export type PrivateObjectKind = "PERFORMANCE" | "FILLS";

export type PutPrivateObject = {
  kind: PrivateObjectKind;
  name: string;
  stream: Readable;
  maxBytes?: number;
};

export type StoredPrivateObject = {
  key: string;
  byteSize: number;
  sha256: string;
};

export interface PrivateObjectStore {
  put(input: PutPrivateObject): Promise<StoredPrivateObject>;
  open(key: string): Promise<Readable>;
  delete(key: string): Promise<void>;
}

export class PrivateStorageError extends Error {
  constructor(public readonly code: "FILE_TOO_LARGE" | "INVALID_OBJECT_KEY", message: string) {
    super(message);
    this.name = "PrivateStorageError";
  }
}
