import { z } from 'zod';
import { codeInput, imageInput, patchInput } from './qr-api.ts';

// Derive the request contracts from the same strict schemas that accept them.
const body = (schema: z.ZodType) => ({
  required: true,
  content: {
    'application/json': {
      schema: {
        ...z.toJSONSchema(schema, { io: 'input' }),
        ...(schema === patchInput && { minProperties: 1 })
      }
    }
  }
});
const metadata = {
  id: z.string(),
  label: z.string(),
  locked: z.boolean(),
  paused: z.boolean(),
  remaining: z.number().nullable(),
  opens: z.number(),
  created: z.iso.datetime(),
  expires: z.iso.datetime().nullable()
};
const result = (description: string, schema: z.ZodType) => ({
  description,
  content: { 'application/json': { schema: z.toJSONSchema(schema) } }
});
const errors = {
  default: result(
    'Request failed. Check the HTTP status and X-Request-Id.',
    z.object({ error: z.string(), code: z.string(), requestId: z.string().optional() })
  )
};
const file = { schema: { type: 'string', format: 'binary' } };
const publicImage = {
  summary: 'Generate an inline 512 px PNG from public text',
  description:
    'No key required. Supply one URL-encoded text value up to 512 UTF-8 bytes. ?=Hello is also accepted. URLs may appear in logs and history. Limit of 30 requests per minute per IP across aliases.',
  security: [],
  parameters: [
    {
      name: 'text',
      in: 'query',
      required: true,
      schema: { type: 'string', minLength: 1, maxLength: 512 },
      example: 'Hello world'
    }
  ],
  responses: { 200: { description: 'Direct QR image', content: { 'image/png': file } }, ...errors }
};
export const qrSpec = {
  openapi: '3.1.0',
  info: {
    title: 'Shefin QR API',
    version: '1.1.0',
    description:
      'Use a key from My account → Security. Only manage keys can access /codes. Keep submitted content, keys and scan URLs private.'
  },
  servers: [{ url: '/api/v1/qr' }],
  security: [{ qrKey: [] }],
  components: { securitySchemes: { qrKey: { type: 'http', scheme: 'bearer' } } },
  paths: {
    '/': { get: publicImage },
    '/images': {
      get: publicImage,
      post: {
        summary: 'Generate a direct QR image',
        requestBody: body(imageInput),
        responses: {
          200: { description: 'QR file', content: { 'image/png': file, 'image/svg+xml': file } },
          ...errors
        }
      }
    },
    '/codes': {
      get: {
        summary: 'List active and paused codes, newest first, ten per page',
        parameters: [
          {
            name: 'page',
            in: 'query',
            schema: { type: 'integer', minimum: 1, maximum: 99999, default: 1 }
          }
        ],
        responses: {
          200: result(
            'Account library',
            z.object({ page: z.number(), more: z.boolean(), items: z.array(z.object(metadata)) })
          ),
          ...errors
        }
      },
      post: {
        summary: 'Create a managed code',
        requestBody: body(codeInput),
        responses: {
          201: result(
            'Save this one-time scan URL and image data URI.',
            z.object({ ...metadata, url: z.string(), image: z.string() })
          ),
          ...errors
        }
      }
    },
    '/codes/{id}': {
      parameters: [
        {
          name: 'id',
          in: 'path',
          required: true,
          schema: { type: 'string', pattern: '^[a-f0-9]{32}$' }
        }
      ],
      get: {
        summary: 'Read metadata without consuming a scan',
        responses: { 200: result('Code metadata', z.object(metadata)), ...errors }
      },
      patch: {
        summary: 'Rename, pause or resume a code',
        requestBody: body(patchInput),
        responses: { 204: { description: 'Updated' }, ...errors }
      },
      delete: {
        summary: 'Permanently revoke a code',
        responses: { 204: { description: 'Revoked' }, ...errors }
      }
    }
  }
};
