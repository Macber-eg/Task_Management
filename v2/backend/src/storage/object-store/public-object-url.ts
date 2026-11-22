import { readStorageConfig, type StorageConfig } from "./storage-config";

type PublicUrlConfig = Pick<
  StorageConfig,
  "endpoint" | "region" | "bucket" | "publicBaseUrl" | "forcePathStyle"
>;

const AWS_HOST = /\.amazonaws\.com(\.cn)?$/;

function trimTrailingSlashes(value: string) {
  return value.replace(/\/+$/, "");
}

/**
 * Where browsers read the bucket's objects, without a trailing slash:
 * `S3_PUBLIC_BASE_URL` when set, otherwise the address the S3 client itself
 * uses for `S3_ENDPOINT`, `S3_REGION` and `S3_FORCE_PATH_STYLE`.
 */
export function publicObjectBaseUrl(config: PublicUrlConfig): string {
  if (config.publicBaseUrl) return trimTrailingSlashes(config.publicBaseUrl);

  const endpoint = new URL(config.endpoint);
  const path = trimTrailingSlashes(endpoint.pathname);
  // A bucket name with dots does not match the TLS certificate of a
  // virtual-hosted address, so the SDK addresses it by path as well.
  if (config.forcePathStyle || config.bucket.includes(".")) {
    return `${endpoint.origin}${path}/${encodeURIComponent(config.bucket)}`;
  }

  const aws = AWS_HOST.exec(endpoint.hostname);
  if (aws) {
    return `https://${config.bucket}.s3.${config.region}.amazonaws.com${aws[1] ?? ""}`;
  }
  return `${endpoint.protocol}//${config.bucket}.${endpoint.host}${path}`;
}

/** The base for the current configuration; null without (valid) storage. */
export function configuredPublicObjectBaseUrl(): string | null {
  try {
    return publicObjectBaseUrl(readStorageConfig());
  } catch {
    return null;
  }
}

/** An object's public URL; `key` is the full key, `S3_KEY_PREFIX` applied. */
export function publicObjectUrl(
  key: string,
  baseUrl: string = publicObjectBaseUrl(readStorageConfig()),
): string {
  const path = key.split("/").map(encodeURIComponent).join("/");
  return `${baseUrl}/${path}`;
}
