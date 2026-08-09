import { z } from "zod";

const serverEnvSchema = z.object({
  DATABASE_URL: z.string().url(),
  DATABASE_TEST_URL: z.string().url().optional(),
  PRIVATE_UPLOAD_DIR: z.string().min(1),
  PRIVATE_STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
  S3_ENDPOINT: z.string().url().optional(),
  S3_REGION: z.string().min(1).optional(),
  S3_BUCKET: z.string().min(1).optional(),
  S3_ACCESS_KEY_ID: z.string().min(1).optional(),
  S3_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.string().url(),
}).superRefine((env, context) => {
  if (env.PRIVATE_STORAGE_DRIVER !== "s3") return;
  for (const key of ["S3_REGION", "S3_BUCKET"] as const) {
    if (!env[key]) context.addIssue({ code: "custom", path: [key], message: `${key} is required for S3 storage.` });
  }
  if (Boolean(env.S3_ACCESS_KEY_ID) !== Boolean(env.S3_SECRET_ACCESS_KEY)) {
    context.addIssue({ code: "custom", path: ["S3_ACCESS_KEY_ID"], message: "Both S3 credentials must be set together." });
  }
});

export const serverEnv = serverEnvSchema.parse(process.env);
