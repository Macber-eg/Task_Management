import { vi } from "vitest";

/** The public object base `stubStorageEnv` yields. */
export const PUBLIC_OBJECT_BASE =
  "https://kaneo-files.s3.eu-north-1.amazonaws.com";

/**
 * An AWS bucket configuration that never reaches AWS (tests replace the
 * `ObjectStore`), so public URLs do not depend on the developer's `.env`.
 */
export function stubStorageEnv(overrides: Record<string, string> = {}) {
  const env: Record<string, string> = {
    S3_ENDPOINT: "https://s3.eu-north-1.amazonaws.com",
    S3_REGION: "eu-north-1",
    S3_BUCKET: "kaneo-files",
    S3_FORCE_PATH_STYLE: "false",
    S3_PUBLIC_BASE_URL: "",
    S3_KEY_PREFIX: "",
    S3_ACCESS_KEY_ID: "",
    S3_SECRET_ACCESS_KEY: "",
    ...overrides,
  };
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
}
