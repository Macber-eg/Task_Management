import { describe, expect, it } from "vitest";
import { contentReferencesAsset, extractAssetIds } from "./asset-references";

describe("extractAssetIds", () => {
  it("extracts asset IDs from content with /api/asset/ URLs", () => {
    const content =
      '<p>Hello <img src="http://localhost:1337/api/asset/abc123" /> world <img src="/api/asset/def456" /></p>';
    expect(extractAssetIds(content)).toEqual(new Set(["abc123", "def456"]));
  });

  it("returns empty set for null/undefined/empty content", () => {
    expect(extractAssetIds(null)).toEqual(new Set());
    expect(extractAssetIds(undefined)).toEqual(new Set());
    expect(extractAssetIds("")).toEqual(new Set());
  });

  it("returns empty set when no asset URLs are present", () => {
    expect(extractAssetIds("<p>No images here</p>")).toEqual(new Set());
  });

  it("deduplicates repeated asset IDs", () => {
    const content = "/api/asset/abc123 and again /api/asset/abc123";
    expect(extractAssetIds(content)).toEqual(new Set(["abc123"]));
  });

  it("does not treat asset ID prefixes as references", () => {
    expect(contentReferencesAsset("/api/asset/abc123xyz", "abc123")).toBe(
      false,
    );
    expect(contentReferencesAsset("/api/asset/abc123", "abc123")).toBe(true);
  });
});

describe("extractAssetIds with public object URLs", () => {
  const base = "https://kaneo-files.s3.eu-north-1.amazonaws.com";
  const key = (id: string, name = "diagram") =>
    `workspace/w1/project/p1/task/t1/descriptions/${name}-1717171717000-${id}.png`;

  it("reads the asset id from the end of a key under this instance's base", () => {
    const content = `<p><img src="${base}/${key("abc123")}" alt="x"></p>
![shot](${base}/${key("def456", "release-2024-final")} "title")
[file](${base}/staging%20files/${key("ghi789")}?download=1)`;
    expect(extractAssetIds(content, base)).toEqual(
      new Set(["abc123", "def456", "ghi789"]),
    );
  });

  it("recognises old asset route links next to public URLs", () => {
    const content = `/api/asset/old1 and ${base}/${key("new1")}`;
    expect(extractAssetIds(content, base)).toEqual(new Set(["old1", "new1"]));
  });

  it("ignores links outside this instance's public base", () => {
    const content = [
      `https://other-bucket.s3.eu-north-1.amazonaws.com/${key("foreign1")}`,
      `https://cdn.example.com/${key("foreign2")}`,
      `${base}.evil.example/${key("foreign3")}`,
    ].join(" ");
    expect(extractAssetIds(content, base)).toEqual(new Set());
  });

  it("ignores public URLs that are not task files", () => {
    const content = `${base}/workspace/w1/project/p1/backgrounds/background-abc`;
    expect(extractAssetIds(content, base)).toEqual(new Set());
  });

  it("only recognises the old form without a configured bucket", () => {
    expect(extractAssetIds(`${base}/${key("abc123")}`, null)).toEqual(
      new Set(),
    );
  });

  it("matches whole asset ids only", () => {
    expect(
      contentReferencesAsset(`${base}/${key("abc123xyz")}`, "abc123", base),
    ).toBe(false);
    expect(
      contentReferencesAsset(`${base}/${key("abc123")}`, "abc123", base),
    ).toBe(true);
  });
});
