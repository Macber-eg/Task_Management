import { describe, expect, it } from "vitest";
import { referencedDraftAssetIds } from "./referenced-draft-asset-ids";

const base = "https://kaneo-files.s3.eu-north-1.amazonaws.com/workspace/w";

describe("referencedDraftAssetIds", () => {
  it("keeps staged uploads whose returned URL the description links to", () => {
    const staged = [
      { id: "a1", url: `${base}/image-1717171717000-a1.png` },
      { id: "a2", url: `${base}/image-1717171717000-a2.png` },
    ];
    expect(
      referencedDraftAssetIds(`![image](${staged[1]?.url})`, staged),
    ).toEqual(["a2"]);
  });

  it("still recognises asset route links", () => {
    expect(
      referencedDraftAssetIds("![image](http://api.test/api/asset/old1)", [
        { id: "old1", url: "http://api.test/api/asset/old1" },
        { id: "gone", url: `${base}/gone.png` },
      ]),
    ).toEqual(["old1"]);
  });
});
