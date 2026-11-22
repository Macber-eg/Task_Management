export type StagedDraftAsset = { id: string; url: string };

/**
 * Staged uploads the description still links to, by the URL the upload
 * returned or, for links written before files were public, `/asset/<id>`.
 */
export function referencedDraftAssetIds(
  description: string,
  staged: StagedDraftAsset[],
): string[] {
  return staged
    .filter(
      ({ id, url }) =>
        description.includes(url) || description.includes(`/asset/${id}`),
    )
    .map(({ id }) => id);
}
