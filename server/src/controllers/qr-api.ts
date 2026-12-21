import type { RequestHandler } from 'express';
import { z } from 'zod';
import { origin } from '../config/env.ts';
import { codeInput, imageInput, identifier, patchInput } from '../schemas/qr-api.ts';
import { encodeContent, InvalidQr, renderImage } from '../services/qr-render.ts';
import { findCode, library, removeCode, saveCode, updateCode } from '../services/qr-codes.ts';
import { seal } from '../shared/qr-secure.ts';
import { token } from '../utils/crypto.ts';

// Bound native image buffers and password derivations even during bursts
// from multiple accounts. No unbounded queue of requests containing secrets.
let rendering = 0;
function renderer(handler: RequestHandler): RequestHandler {
  return async (req, res, next) => {
    if (rendering >= 4)
      return res
        .status(503)
        .set('Retry-After', '2')
        .json({ code: 'QR_BUSY', error: 'Renderer busy. Try again shortly.' });
    rendering++;
    try {
      await handler(req, res, next);
    } catch (error) {
      if (error instanceof InvalidQr)
        return res.status(422).json({ code: 'INVALID_QR', error: error.message });
      throw error;
    } finally {
      rendering--;
    }
  };
}

// Link wrappers append campaign identifiers. Never encode these into the QR
// or reject an otherwise valid link because it was shared through another app.
const trackingParameter =
  /^(?:utm_[a-z0-9_]+|gclid|fbclid|msclkid|dclid|gbraid|wbraid|igshid|mc_cid|mc_eid)$/i;

export const publicTextImage = renderer(async (req, res) => {
  const query = req.query;
  const invalid = (error: string) => res.status(400).json({ code: 'INVALID_TEXT', error });
  // Express already decoded the value. Keep encoded &, + and # as literal text.
  const text = query.text ?? query[''];
  if (Array.isArray(text) || (query.text !== undefined && query[''] !== undefined))
    return invalid('Send the text once, using either ?text=Hello or ?=Hello.');
  if (typeof text !== 'string' || !text.trim())
    return invalid('Add text to the URL, for example /api/qr?text=Hello%20world.');
  if (Buffer.byteLength(text) > 512)
    return invalid('Shorten the text to 512 UTF-8 bytes or fewer.');
  for (const name of Object.keys(query)) {
    if (name === 'text' || name === '' || trackingParameter.test(name)) continue;
    // Some rewrites also forward the catch-all route parameter.
    if (name === 'path' && query.path === req.path.slice('/api/'.length)) continue;
    return invalid(
      'Remove extra parameters. Encode & as %26, + as %2B and # as %23 inside the text.'
    );
  }
  const image = await renderImage(text, { size: 512, format: 'png' });
  res.set('Content-Disposition', 'inline; filename="qr.png"').type(image.type).send(image.buffer);
});

export const directImage = renderer(async (req, res) => {
  const input = imageInput.parse(req.body);
  const image = await renderImage(encodeContent(input.content, false), input);
  res
    .set('Content-Disposition', 'attachment; filename="qr.' + input.format + '"')
    .type(image.type)
    .send(image.buffer);
});

export const createManaged = renderer(async (req, res) => {
  const input = codeInput.parse(req.body);
  const expires = input.expires ? new Date(input.expires) : null;
  if (expires && expires.getTime() <= Date.now())
    throw new InvalidQr('Choose a future expiry time.');
  if (input.password && input.password.trim().length < 12)
    throw new InvalidQr('Use at least 12 characters for the password.');
  const message = encodeContent(input.content, true);
  if (Buffer.byteLength(message) > 12260) throw new InvalidQr('Shorten your QR content.');
  const { secret, proof, ciphertext } = await seal(message, input.password ?? '');
  const id = token().slice(0, 32);
  const url = (origin || 'http://localhost:3000') + '/qr/open/' + id + '-' + secret;
  // Render before insertion. A rejected logo or design must not leave a
  // managed record with a scan URL that nobody received.
  const image = await renderImage(url, input);
  if (expires && expires.getTime() <= Date.now())
    throw new InvalidQr('Choose a later expiry time.');
  const info = await saveCode(id, res.locals.qrOwner, {
    label: input.label,
    limit: input.limit ?? null,
    expires,
    locked: !!input.password,
    proof,
    ciphertext
  });
  res
    .location('/api/v1/qr/codes/' + id)
    .status(201)
    .json({
      ...info,
      url,
      image: 'data:' + image.type + ';base64,' + image.buffer.toString('base64')
    });
});

const missing = { error: 'Code unavailable.', code: 'QR_NOT_FOUND' };
const pageQuery = z.strictObject({
  page: z
    .string()
    .regex(/^[1-9]\d{0,4}$/)
    .default('1')
});
export const listManaged: RequestHandler = async (req, res) => {
  const page = Number(pageQuery.parse(req.query).page);
  res.json({ page, ...(await library(res.locals.qrOwner, page - 1)) });
};
export const readManaged: RequestHandler = async (req, res) => {
  const info = await findCode(res.locals.qrOwner, identifier.parse(req.params.id));
  if (!info) return res.status(404).json(missing);
  res.json(info);
};
export const editManaged: RequestHandler = async (req, res) => {
  const changed = await updateCode(
    res.locals.qrOwner,
    identifier.parse(req.params.id),
    patchInput.parse(req.body)
  );
  if (!changed) return res.status(404).json(missing);
  res.status(204).end();
};
export const deleteManaged: RequestHandler = async (req, res) => {
  if (!(await removeCode(res.locals.qrOwner, identifier.parse(req.params.id))))
    return res.status(404).json(missing);
  res.status(204).end();
};
