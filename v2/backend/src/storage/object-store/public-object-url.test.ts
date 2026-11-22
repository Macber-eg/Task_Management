import { afterEach, describe, expect, it, vi } from "vitest";
import {
  configuredPublicObjectBaseUrl,
  publicObjectBaseUrl,
  publicObjectUrl,
} from "./public-object-url";

const aws = {
  endpoint: "https://s3.eu-north-1.amazonaws.com",
  region: "eu-north-1",
  bucket: "kaneo-files",
  publicBaseUrl: undefined,
  forcePathStyle: false,
};

describe("publicObjectBaseUrl", () => {
  it("uses the virtual-hosted AWS address when path style is off", () => {
    expect(publicObjectBaseUrl(aws)).toBe(
      "https://kaneo-files.s3.eu-north-1.amazonaws.com",
    );
    expect(
      publicObjectBaseUrl({ ...aws, endpoint: "https://s3.amazonaws.com" }),
    ).toBe("https://kaneo-files.s3.eu-north-1.amazonaws.com");
    expect(
      publicObjectBaseUrl({
        ...aws,
        endpoint: "https://s3.cn-north-1.amazonaws.com.cn",
        region: "cn-north-1",
      }),
    ).toBe("https://kaneo-files.s3.cn-north-1.amazonaws.com.cn");
  });

  it("puts the bucket in the path when path style is on (the default)", () => {
    expect(publicObjectBaseUrl({ ...aws, forcePathStyle: true })).toBe(
      "https://s3.eu-north-1.amazonaws.com/kaneo-files",
    );
    expect(
      publicObjectBaseUrl({
        ...aws,
        endpoint: "http://minio.local:9000/",
        forcePathStyle: true,
      }),
    ).toBe("http://minio.local:9000/kaneo-files");
  });

  it("prefixes the bucket to other providers' hosts in virtual-hosted style", () => {
    expect(
      publicObjectBaseUrl({
        ...aws,
        endpoint: "https://fra1.digitaloceanspaces.com",
      }),
    ).toBe("https://kaneo-files.fra1.digitaloceanspaces.com");
  });

  it("addresses buckets with dots by path", () => {
    expect(publicObjectBaseUrl({ ...aws, bucket: "files.kaneo.app" })).toBe(
      "https://s3.eu-north-1.amazonaws.com/files.kaneo.app",
    );
  });

  it("prefers S3_PUBLIC_BASE_URL without its trailing slashes", () => {
    expect(
      publicObjectBaseUrl({ ...aws, publicBaseUrl: "https://cdn.kaneo.app//" }),
    ).toBe("https://cdn.kaneo.app");
  });
});

describe("publicObjectUrl", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("encodes each key segment and keeps the slashes", () => {
    expect(
      publicObjectUrl(
        "my prefix/workspace/w1/a+b-1-id.png",
        "https://cdn.kaneo.app",
      ),
    ).toBe("https://cdn.kaneo.app/my%20prefix/workspace/w1/a%2Bb-1-id.png");
  });

  it("reads the storage configuration by default", () => {
    vi.stubEnv("S3_ENDPOINT", "https://s3.eu-north-1.amazonaws.com");
    vi.stubEnv("S3_REGION", "eu-north-1");
    vi.stubEnv("S3_BUCKET", "kaneo-files");
    vi.stubEnv("S3_FORCE_PATH_STYLE", "false");
    vi.stubEnv("S3_PUBLIC_BASE_URL", "");
    vi.stubEnv("S3_ACCESS_KEY_ID", "");
    vi.stubEnv("S3_SECRET_ACCESS_KEY", "");

    expect(publicObjectUrl("workspace/w1/file-1-abc.png")).toBe(
      "https://kaneo-files.s3.eu-north-1.amazonaws.com/workspace/w1/file-1-abc.png",
    );
    expect(configuredPublicObjectBaseUrl()).toBe(
      "https://kaneo-files.s3.eu-north-1.amazonaws.com",
    );
  });

  it("has no configured base without storage", () => {
    vi.stubEnv("S3_ENDPOINT", "");
    vi.stubEnv("S3_BUCKET", "");
    expect(configuredPublicObjectBaseUrl()).toBeNull();
  });
});
