import { FormError } from '../models/forms.ts';
import { EventError } from '../models/events.ts';
import { ArtworkUnavailable } from '../services/artwork.ts';
import { randomUUID } from 'node:crypto';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import {
  MongoNetworkError,
  MongoOperationTimeoutError,
  MongoServerError,
  MongoServerSelectionError
} from 'mongodb';
import { z } from 'zod';

export const requestContext: RequestHandler = (_req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    'Referrer-Policy': 'no-referrer'
  });
  res.set('X-Request-Id', randomUUID());
  res.set('Cache-Control', 'private, no-store');
  next();
};

function failure(status: number, code: string, error: string) {
  return { status, code, error };
}

function classify(err: unknown) {
  if (err instanceof FormError) return failure(err.status, 'FORM_ERROR', err.message);
  if (err instanceof EventError) return failure(err.status, 'EVENT_ERROR', err.message);
  if (err instanceof ArtworkUnavailable)
    return failure(
      503,
      'ARTWORK_UNAVAILABLE',
      'Image storage unavailable. Try saving again later.'
    );
  if (err instanceof z.ZodError)
    return failure(400, 'INVALID_INPUT', 'Check the submitted fields.');
  if (err instanceof MongoServerError && err.code === 11000)
    return failure(409, 'CONFLICT', 'A matching record already exists. Refresh and try again.');
  if (
    err instanceof MongoNetworkError ||
    err instanceof MongoServerSelectionError ||
    err instanceof MongoOperationTimeoutError ||
    (err instanceof MongoServerError && [50, 91, 11600, 11602, 10107].includes(Number(err.code)))
  )
    return failure(
      503,
      'DATABASE_UNAVAILABLE',
      'Service temporarily unavailable. Check your changes before retrying.'
    );
  // Body parser errors can contain the raw request. Only use known error types.
  if (err instanceof Error && 'type' in err) {
    switch (err.type) {
      case 'entity.too.large':
        return failure(
          413,
          'BODY_TOO_LARGE',
          'limit' in err && err.limit === 160 * 1024
            ? 'Request exceeds the 160 KB limit.'
            : 'Request exceeds the 1 MB limit.'
        );
      case 'entity.parse.failed':
        return failure(400, 'INVALID_JSON', 'Send a valid JSON object or array.');
      case 'charset.unsupported':
      case 'encoding.unsupported':
        return failure(415, 'UNSUPPORTED_ENCODING', 'Send UTF-8 JSON with a supported encoding.');
      case 'request.aborted':
      case 'request.size.invalid':
        return failure(400, 'INCOMPLETE_REQUEST', 'The request was incomplete.');
    }
  }
  if (err instanceof URIError && 'status' in err && err.status === 400)
    return failure(400, 'INVALID_URL', 'Check the URL encoding.');
  return failure(500, 'INTERNAL_ERROR', 'The server could not complete your request.');
}

export const handleError: ErrorRequestHandler = (err: unknown, req, res, _next) => {
  if (res.headersSent) {
    // A streaming response cannot be replaced with an error document.
    res.destroy();
    return;
  }
  if (res.destroyed) return;
  const { status, code, error } = classify(err);
  const requestId = res.get('X-Request-Id');
  if (status >= 500) {
    res.locals.incidentCode = code;
    // Never log raw URLs, cookies, database messages, input values or provider payloads.
    console.error(
      JSON.stringify({
        requestId,
        method: req.method,
        route: req.route?.path,
        status,
        code,
        kind: err instanceof Error ? err.constructor.name : 'Unknown'
      })
    );
  }
  if (status === 503) res.set('Retry-After', '5');
  res
    .status(status)
    .json({ error, code: status === 503 ? 'SERVICE_UNAVAILABLE' : code, requestId });
};
