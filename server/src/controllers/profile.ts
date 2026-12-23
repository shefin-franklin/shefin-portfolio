import { saveArtwork } from '../services/artwork.ts';
import {
  accountBackground,
  artworkFields,
  defaultLogo,
  defaultPalette
} from '../shared/profile-art.ts';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { accounts, type Account } from '../models/account.ts';
import { address, assignedRole, teamRole } from '../services/identity.ts';
import { member } from '../services/tool-session.ts';
import { isAdmin } from '../shared/workflow.ts';
import { digest } from '../utils/crypto.ts';
import { normalizeDestination } from '../shared/short-links.ts';

const name = z
  .string()
  .trim()
  .min(2)
  .max(50)
  .regex(/^[^\p{Cc}\p{Bidi_Control}]+$/u);
const details = z.strictObject({
  newsletter: z.boolean().optional(),
  name,
  revision: z.string().length(64),
  bio: z
    .string()
    .trim()
    .max(160)
    .regex(/^[^\p{Bidi_Control}]*$/u),
  website: z
    .string()
    .trim()
    .max(512)
    .refine((value) => !value || !!normalizeDestination(value)),
  ...artworkFields
});
// Keep older name-only clients working. Never accept email, role or verification
// flags from a profile form. Those belong to the account administration flow.
const patch = z.union([details, z.strictObject({ name })]);
function revision(account: Account) {
  return digest(
    JSON.stringify([account.owner, account.name, account.profileVersion, !!account.newsletter])
  );
}
export const me: RequestHandler = (req, res) => {
  const a = req.account;
  res.set('Cache-Control', 'private, no-store').json({
    member: member(req),
    canDelete: assignedRole(a) === 'User',
    name: a.name,
    email: address(a),
    admin: isAdmin(teamRole(a)),
    teamRole: teamRole(a),
    providers: Object.keys(a.providers ?? {}),
    socialOnly: !!a.socialOnly,
    verified: !!a.emailVerifiedAt,
    newsletter: !!a.newsletter,
    createdAt: a.createdAt,
    revision: revision(a),
    bio: a.personal?.bio ?? '',
    website: a.personal?.website ?? '',
    photo: a.personal?.photo ?? '',
    logo: a.personal?.logo ?? defaultLogo(a.name),
    palette: a.personal?.palette ?? defaultPalette,
    logoColor: a.personal?.logoColor ?? '',
    background: a.personal?.background ?? accountBackground,
    banner: a.personal?.banner ?? ''
  });
};
export const profile: RequestHandler = async (req, res) => {
  const data = patch.parse(req.body);
  const account = req.account;
  const { _id } = account;
  const stale = () =>
    res
      .status(409)
      .json({ error: 'Your profile changed. Reload the latest details before saving.' });
  if ('revision' in data && data.revision !== revision(account)) return stale();
  if ('revision' in data) await saveArtwork(account.owner, data, [account.personal]);
  const changes =
    'revision' in data
      ? {
          ...(!account.appId && data.newsletter !== undefined && { newsletter: data.newsletter }),
          personal: {
            bio: data.bio,
            website: normalizeDestination(data.website) ?? '',
            photo: data.photo,
            // Older clients only send a photo. Preserve the other design choices.
            logo: data.logo ?? account.personal?.logo,
            palette: data.palette ?? account.personal?.palette ?? defaultPalette,
            logoColor: data.logoColor ?? account.personal?.logoColor ?? '',
            background: data.background ?? account.personal?.background ?? accountBackground,
            banner: data.banner ?? account.personal?.banner ?? ''
          }
        }
      : {};
  // A separate revision lets profile edits update other tabs without revoking sessions.
  const updated = await accounts.findOneAndUpdate(
    {
      _id,
      version: account.version,
      name: account.name,
      // A concurrent sign-in can opt in without editing the other profile fields.
      newsletter: account.newsletter ?? { $exists: false },
      profileVersion: account.profileVersion ?? { $exists: false }
    },
    {
      $set: { name: data.name, ...changes },
      $inc: { profileVersion: 1 },
      $unset: { firstName: 1, lastName: 1 }
    },
    { returnDocument: 'after' }
  );
  if (!updated) return stale();
  res.locals.changedOwner = updated.owner;
  res.json({
    name: updated.name,
    revision: revision(updated),
    ...(updated.personal?.photo?.startsWith('https:') && { photo: updated.personal.photo }),
    ...(updated.personal?.banner?.startsWith('https:') && { banner: updated.personal.banner })
  });
};
