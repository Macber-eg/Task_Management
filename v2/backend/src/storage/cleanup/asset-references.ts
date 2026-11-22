import { assetIdOfObjectPath } from "../object-store/object-keys";
import { configuredPublicObjectBaseUrl } from "../object-store/public-object-url";

/** Links saved before files were public: `<API>/api/asset/<id>`. */
const ASSET_ROUTE_PATTERN = /\/api\/asset\/([a-z0-9]+)/gi;

/** The rest of a URL, up to what ends a link in Markdown or HTML. */
const URL_PATH = String.raw`[^\s"'<>()\[\]\\]*`;

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function publicUrlAssetIds(content: string, publicBaseUrl: string) {
  const pattern = new RegExp(
    `${escapeRegExp(publicBaseUrl)}/(${URL_PATH})`,
    "gi",
  );
  const ids: string[] = [];
  for (const match of content.matchAll(pattern)) {
    const path = (match[1] ?? "").split(/[?#]/)[0] ?? "";
    const id = assetIdOfObjectPath(path);
    if (id) ids.push(id);
  }
  return ids;
}

/**
 * Ids of the assets a description, comment or activity links to, by the
 * asset route or by a public object URL under this instance's bucket base.
 * Links to anywhere else are not this instance's files and are ignored.
 */
export function extractAssetIds(
  content: string | null | undefined,
  publicBaseUrl: string | null = configuredPublicObjectBaseUrl(),
): Set<string> {
  const ids = new Set<string>();
  if (!content) return ids;

  for (const match of content.matchAll(ASSET_ROUTE_PATTERN)) {
    if (match[1]) ids.add(match[1]);
  }
  if (publicBaseUrl) {
    for (const id of publicUrlAssetIds(content, publicBaseUrl)) ids.add(id);
  }

  return ids;
}

export function contentReferencesAsset(
  content: string | null | undefined,
  assetId: string,
  publicBaseUrl?: string | null,
): boolean {
  return extractAssetIds(content, publicBaseUrl).has(assetId);
}
