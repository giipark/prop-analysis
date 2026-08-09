import { describe, expect, it } from "vitest";
import { LocalPrivateObjectStore } from "./local-store";
import { S3PrivateObjectStore } from "./s3-store";
import { createPrivateObjectStore } from "./index";

describe("createPrivateObjectStore", () => {
  it("selects local storage by default", () => {
    expect(createPrivateObjectStore({ PRIVATE_STORAGE_DRIVER: "local", PRIVATE_UPLOAD_DIR: "./private" }))
      .toBeInstanceOf(LocalPrivateObjectStore);
  });

  it("creates an S3-compatible private store when configured", () => {
    expect(createPrivateObjectStore({
      PRIVATE_STORAGE_DRIVER: "s3", PRIVATE_UPLOAD_DIR: "./private", S3_REGION: "auto",
      S3_BUCKET: "private", S3_ENDPOINT: "https://objects.example.test",
      S3_ACCESS_KEY_ID: "key", S3_SECRET_ACCESS_KEY: "secret",
    })).toBeInstanceOf(S3PrivateObjectStore);
  });
});
