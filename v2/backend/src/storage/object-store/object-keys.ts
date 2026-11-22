import { createId } from "@paralleldrive/cuid2";
import { storageKeyPrefix } from "./storage-config";

export type UploadSurface = "description" | "comment";

type TaskObjectScope = {
  workspaceId: string;
  projectId: string;
  taskId: string;
  surface: UploadSurface;
};

type ProjectObjectScope = { workspaceId: string; projectId: string };

export function sanitizePathSegment(value: string) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "-")
      .replace(/-{2,}/g, "-")
      .replace(/^-+|-+$/g, "") || "file"
  );
}

export function getFileExtension(filename: string) {
  const normalized = filename.trim();
  const extension = normalized.includes(".")
    ? normalized.split(".").pop() || ""
    : "";

  return sanitizePathSegment(extension).slice(0, 12);
}

export function applyKeyPrefix(prefix: string, key: string) {
  if (!prefix) return key;
  const trimmed = prefix.replace(/\/+$/, "");
  return `${trimmed}/${key}`;
}

export function buildObjectKeyPrefix(scope: TaskObjectScope) {
  const surfaceFolder =
    scope.surface === "comment" ? "comments" : "descriptions";

  return [
    "workspace",
    sanitizePathSegment(scope.workspaceId),
    "project",
    sanitizePathSegment(scope.projectId),
    "task",
    sanitizePathSegment(scope.taskId),
    surfaceFolder,
  ].join("/");
}

type TaskObjectFile = TaskObjectScope & { filename: string; assetId: string };

/**
 * A new key for a task asset, without the `S3_KEY_PREFIX`. The file name
 * ends with the asset row's id, so its public URL names the asset it shows
 * (see `extractAssetIds`).
 */
export function buildObjectKey(scope: TaskObjectFile) {
  const extension = getFileExtension(scope.filename);
  const baseName = sanitizePathSegment(
    scope.filename.replace(/\.[^/.]+$/, "") || "image",
  ).slice(0, 64);

  return `${buildObjectKeyPrefix(scope)}/${baseName}-${Date.now()}-${scope.assetId}.${extension}`;
}

/** A new key for a task asset, `S3_KEY_PREFIX` applied. */
export function buildStorageObjectKey(scope: TaskObjectFile) {
  return applyKeyPrefix(storageKeyPrefix(), buildObjectKey(scope));
}

export function buildProjectBackgroundObjectKeyPrefix(
  scope: ProjectObjectScope,
) {
  return [
    "workspace",
    sanitizePathSegment(scope.workspaceId),
    "project",
    sanitizePathSegment(scope.projectId),
    "backgrounds",
  ].join("/");
}

export function buildProjectBackgroundObjectKey(scope: ProjectObjectScope) {
  const version = createId();
  return {
    rawKey: `${buildProjectBackgroundObjectKeyPrefix(scope)}/background-${version}`,
    version,
  };
}

const TASK_OBJECT_NAME = /-\d+-([a-z0-9]+)(?:\.[a-z0-9_-]+)?$/i;

/**
 * The asset id a task object key or URL path ends with (see
 * `buildObjectKey`), or null when it has another shape. Keys issued before
 * they carried the id have a random id in that place, so callers compare
 * the result with asset ids rather than trust it.
 */
export function assetIdOfObjectPath(path: string): string | null {
  const name = path.slice(path.lastIndexOf("/") + 1);
  return TASK_OBJECT_NAME.exec(name)?.[1] ?? null;
}
