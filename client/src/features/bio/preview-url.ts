// Give messaging clients a new URL after a publication or a card redesign.
// Copied links, canonical metadata and QR codes keep the stable page address.
export function versionedShareUrl(url: string, revision?: number) {
  return revision ? url + '?design=3&v=' + revision : url;
}

export function previewPath(handle: string, revision?: number) {
  return versionedShareUrl('/share/bio/' + handle, revision);
}
