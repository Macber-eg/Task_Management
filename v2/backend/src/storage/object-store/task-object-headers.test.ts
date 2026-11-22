import { describe, expect, it } from "vitest";
import { taskObjectHeaders } from "./task-object-headers";

describe("taskObjectHeaders", () => {
  it("serves supported images inline", () => {
    expect(taskObjectHeaders("diagram.png", "image/png")).toEqual({
      contentType: "image/png",
      contentDisposition: `inline; filename="diagram.png"; filename*=UTF-8''diagram.png`,
      cacheControl: "public, max-age=31536000, immutable",
    });
  });

  it("downloads anything else, with its encoded name", () => {
    expect(taskObjectHeaders("Résumé.html", "text/html")).toEqual({
      contentType: "text/html",
      contentDisposition: `attachment; filename="Resume.html"; filename*=UTF-8''R%C3%A9sum%C3%A9.html`,
      cacheControl: "public, max-age=31536000, immutable",
    });
    expect(
      taskObjectHeaders("logo.svg", "image/svg+xml").contentDisposition,
    ).toMatch(/^attachment;/);
  });
});
