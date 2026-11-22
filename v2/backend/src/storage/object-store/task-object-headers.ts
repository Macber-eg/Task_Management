import { contentDisposition } from "../asset/content-disposition";
import { isImageContentType } from "./image-content-types";
import type { ObjectHeaders } from "./object-store";

// A task file's key is never written twice, so any copy stays valid.
const IMMUTABLE = "public, max-age=31536000, immutable";

/**
 * What S3 sends with a task file read through its public URL, matching the
 * asset route: supported images inline, everything else as a download.
 */
export function taskObjectHeaders(
  filename: string,
  contentType: string,
): ObjectHeaders {
  return {
    contentType,
    contentDisposition: contentDisposition(
      filename,
      isImageContentType(contentType),
    ),
    cacheControl: IMMUTABLE,
  };
}
