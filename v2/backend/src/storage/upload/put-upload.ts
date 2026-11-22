import type { Logger } from "@nestjs/common";
import { HTTPException } from "../../common/errors/http-exception";
import type { ObjectHeaders, ObjectStore } from "../object-store/object-store";
import type { ValidatedUpload } from "./validate-upload";

/** Writes an upload's bytes; provider errors never reach the client. */
export async function putUpload(
  store: ObjectStore,
  logger: Logger,
  key: string,
  upload: ValidatedUpload,
  headers: ObjectHeaders = { contentType: upload.contentType },
): Promise<void> {
  try {
    await store.put(key, upload.body, headers);
  } catch (error) {
    logger.error(
      `Failed to store an upload (${error instanceof Error ? error.name : "unknown error"})`,
    );
    throw new HTTPException(503, {
      message: "Unable to store the uploaded file.",
    });
  }
}
