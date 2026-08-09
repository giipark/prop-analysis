import { LocalPrivateObjectStore } from "./local-store";
import { createS3Client, S3PrivateObjectStore } from "./s3-store";
import type { PrivateObjectStore } from "./types";

export type PrivateStorageEnvironment = {
  PRIVATE_STORAGE_DRIVER: "local" | "s3";
  PRIVATE_UPLOAD_DIR: string;
  S3_ENDPOINT?: string;
  S3_REGION?: string;
  S3_BUCKET?: string;
  S3_ACCESS_KEY_ID?: string;
  S3_SECRET_ACCESS_KEY?: string;
};

export function createPrivateObjectStore(env: PrivateStorageEnvironment): PrivateObjectStore {
  if (env.PRIVATE_STORAGE_DRIVER === "local") return new LocalPrivateObjectStore(env.PRIVATE_UPLOAD_DIR);
  if (!env.S3_REGION || !env.S3_BUCKET) throw new Error("S3_REGION and S3_BUCKET are required for S3 storage.");
  const client = createS3Client({
    region: env.S3_REGION,
    endpoint: env.S3_ENDPOINT,
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY,
  });
  return new S3PrivateObjectStore({ bucket: env.S3_BUCKET, client });
}
