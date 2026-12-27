import { v2 as cloudinary } from 'cloudinary';
import sharp from 'sharp';
import { z } from 'zod';
import { db } from '../lib/mongo.ts';
import { accounts } from '../models/account.ts';
import { bios } from '../models/bio.ts';
import { state } from '../models/records.ts';
import { hostedArtwork, type Artwork } from '../shared/profile-art.ts';
import { digest, token } from '../utils/crypto.ts';

export class ArtworkUnavailable extends Error {}

function credentials() {
  const cloud_name = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const api_key = process.env.CLOUDINARY_API_KEY?.trim();
  const api_secret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (!cloud_name && !api_key && !api_secret) return;
  if (!cloud_name || !/^[\w-]+$/.test(cloud_name) || !api_key || !api_secret)
    throw new ArtworkUnavailable();
  return {
    cloud_name,
    api_key,
    api_secret,
    type: 'authenticated',
    resource_type: 'image',
    // Leave time for the database write before the browser’s 12-second deadline.
    timeout: 8000,
    signature_algorithm: 'sha256'
  } as const;
}

type Asset = {
  _id: string;
  owner: string;
  stateId?: string;
  cloud: string;
  checkAt?: Date;
};
const assets = db.collection<Asset>('artwork_assets');
const later = () => new Date(Date.now() + 5 * 60_000);

export async function reviewArtwork(owner: string) {
  await assets.updateMany({ owner }, { $set: { checkAt: later() } });
}

function invalidImage(): never {
  throw new z.ZodError([{ code: 'custom', path: [], message: 'Invalid artwork' }]);
}

type Part = 'photo' | 'banner';

async function prepare(part: Part, value: string) {
  // Decode and re-encode on the server too. Clients can bypass the browser cropper.
  const bytes = Buffer.from(value.slice(value.indexOf(',') + 1), 'base64');
  const image = sharp(bytes, { limitInputPixels: 1024 * 512 });
  const meta = await image.metadata().catch(invalidImage);
  if (
    !['png', 'webp'].includes(meta.format) ||
    !value.startsWith('data:image/' + meta.format + ';') ||
    (meta.pages ?? 1) > 1
  )
    invalidImage();
  const [width, height] = part === 'photo' ? [240, 240] : [960, 320];
  return (
    image
      .resize(width, height, { fit: 'inside', withoutEnlargement: true })
      // Spend a little more encoding time once to reduce bytes on every view.
      .webp({ quality: 82, effort: 5 })
      .toBuffer()
      .catch(invalidImage)
  );
}

async function upload(
  config: NonNullable<ReturnType<typeof credentials>>,
  owner: string,
  part: Part,
  webp: Buffer,
  stateId?: string
) {
  const id = 'portfolio/' + digest(owner) + '/' + part + '/' + token();
  // Register before the remote call so a timeout, stale save or crash cannot orphan an upload.
  await assets.insertOne({ _id: id, owner, stateId, cloud: config.cloud_name, checkAt: later() });
  try {
    const result = await cloudinary.uploader.upload(
      'data:image/webp;base64,' + webp.toString('base64'),
      {
        ...config,
        public_id: id,
        overwrite: false
      }
    );
    if (result.public_id !== id || result.format !== 'webp') throw new ArtworkUnavailable();
    const url = cloudinary.url(id, {
      ...config,
      secure: true,
      sign_url: true,
      long_url_signature: true,
      version: result.version,
      format: 'webp',
      analytics: false
    });
    if (!hostedArtwork.test(url)) throw new ArtworkUnavailable();
    return url;
  } catch {
    throw new ArtworkUnavailable();
  }
}

type Images = Partial<Pick<Artwork, 'photo' | 'banner'>>;
export async function saveArtwork(
  owner: string,
  images: Images,
  previous: (Images | undefined)[],
  stateId?: string
) {
  // A valid URL shape alone never grants permission to adopt another account's file.
  const parts = ['photo', 'banner'] as const;
  for (const part of parts) {
    const value = images[part];
    if (
      value &&
      !value.startsWith('data:') &&
      (!hostedArtwork.test(value) || !previous.some((old) => old?.[part] === value))
    )
      invalidImage();
  }
  // Decode the entire selection before starting any uploads. One malformed
  // image must not leave its valid sibling in the cloud.
  const changed = parts.filter((part) => images[part]?.startsWith('data:'));
  const config = changed.length ? credentials() : undefined;
  // In local storage mode, an unchanged legacy image needs no re-encoding.
  const toPrepare = config
    ? changed
    : changed.filter((part) => !previous.some((old) => old?.[part] === images[part]));
  const prepared = await Promise.all(
    toPrepare.map(async (part) => ({
      part,
      webp: await prepare(part, images[part]!)
    }))
  );
  if (
    previous.some((old) =>
      parts.some((part) => old?.[part]?.startsWith('https:') && old[part] !== images[part])
    )
  )
    await reviewArtwork(owner);
  if (!config) return;
  await Promise.all(
    prepared.map(async ({ part, webp }) => {
      images[part] = await upload(config, owner, part, webp, stateId);
    })
  );
}

// A draft and its last publication can still use a replaced account image.
// Recheck all references after in-flight saves settle, including after a restart.
async function referenced(asset: Asset) {
  const account = await accounts.findOne({ owner: asset.owner }, { projection: { personal: 1 } });
  if (!account) return false;
  const uses = (images?: Images) =>
    [images?.photo, images?.banner].some((url) => url?.endsWith('/' + asset['_id'] + '.webp'));
  if (asset.stateId) return uses((await state.findOne({ _id: asset.stateId }))?.value);
  if (uses(account.personal)) return true;
  const bio = await bios.findOne({ _id: asset.owner }, { projection: { draft: 1, live: 1 } });
  if (uses(bio?.draft) || uses(bio?.live)) return true;
  const published = await db
    .collection<{ _id: string; resume: Images }>('resumes')
    .findOne({ _id: asset.owner }, { projection: { 'resume.photo': 1 } });
  if (uses(published?.resume)) return true;
  for await (const e of db
    .collection<{ details: Images }>('events')
    .find({ owner: asset.owner }, { projection: { 'details.banner': 1 } }))
    if (uses(e.details)) return true;
  for await (const f of db
    .collection<{ config: Images }>('forms')
    .find({ owner: asset.owner }, { projection: { 'config.banner': 1 } }))
    if (uses(f.config)) return true;
  return false;
}

export async function cleanArtwork() {
  const config = credentials();
  if (!config) return;
  const due = { cloud: config.cloud_name, checkAt: { $lte: new Date() } };
  for await (const asset of assets.find(due).sort({ checkAt: 1 }).limit(50)) {
    const key = { _id: asset['_id'], checkAt: asset.checkAt };
    if (await referenced(asset)) {
      await assets.updateOne(key, { $unset: { checkAt: 1 } });
      continue;
    }
    // Claim once across replicas. On provider failure the lease becomes a retry.
    if (!(await assets.updateOne(key, { $set: { checkAt: later() } })).matchedCount) continue;
    const response = await cloudinary.uploader
      .destroy(asset['_id'], {
        ...config,
        invalidate: true
      })
      .catch(() => null);
    if (response?.result === 'ok' || response?.result === 'not found')
      await assets.deleteOne({ _id: asset['_id'] });
    else console.warn('Cloudinary deletion deferred.');
  }
}
