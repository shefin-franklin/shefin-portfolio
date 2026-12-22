import { bios, type BioRecord } from '../models/bio.ts';
import { accounts } from '../models/account.ts';
import { nextChange, visibleLink, type BioWorkspace, type PublishedBio } from '../shared/bio.ts';
import { signal } from './live.ts';

export function workspace(record: BioRecord | null): BioWorkspace {
  return {
    revision: record?.revision,
    draft: record?.draft ?? null,
    handle: record?.handle,
    version: record?.version ?? 0,
    published: !!record?.live,
    blocked: !!record?.blocked,
    views: record?.views ?? 0,
    clicks: record?.clicks ?? {}
  };
}

// Never serialize draft fields, disabled links or a future destination into public HTML.
export async function publicBio(handle: string): Promise<PublishedBio | null> {
  const row = await bios.findOne(
    { handles: handle, blocked: { $ne: true }, live: { $exists: true } },
    { projection: { live: 1, revision: 1 }, timeoutMS: 3500 }
  );
  if (!row?.live || !row.revision) return null;
  const owner = await accounts.findOne(
    { owner: row['_id'], appId: { $exists: false }, suspended: { $ne: true } },
    { projection: { _id: 1 }, timeoutMS: 3500 }
  );
  if (!owner) return null;
  const now = Date.now();
  const { links, ...info } = row.live;
  return {
    ...info,
    revision: row.revision,
    links: links
      .filter((link) => visibleLink(link, now))
      .map(({ id, label, url }) => ({ id, label, url })),
    refreshAfterMs: nextChange(links, now)
  };
}

export function notifyBio(record: BioRecord, publish: boolean) {
  void signal('bio', record['_id']);
  if (publish && record.handle) void signal('bioPublic', record.handle);
}

// Preserve the address only. Removal retries also cover a concurrent final save.
export async function removeBio(owner: string) {
  const row = await bios.findOneAndUpdate(
    { _id: owner, removed: { $ne: true } },
    [{ $replaceWith: { _id: '$_id', handle: '$handle', handles: '$handles', removed: true } }],
    { returnDocument: 'before', projection: { handle: 1 } }
  );
  if (row?.handle) void signal('bioPublic', row.handle);
}
