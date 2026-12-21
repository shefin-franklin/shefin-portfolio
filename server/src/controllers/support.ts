import type { RequestHandler } from 'express';
import { z } from 'zod';
import { collection, maintenanceAt } from '../services/portfolio-store.ts';
import { defaultSupport } from '../shared/portfolio-schema.ts';
import { isTopic, sensitiveQuestion, type Topic } from '../shared/support.ts';
import { modelConfig, generateAnswer } from '../services/support.ts';

// Auth and API docs don't load a portfolio. Read just the switch and its revision.
async function status() {
  const doc = await collection.findOne(
    { _id: 'site' },
    {
      projection: { support: 1, revision: 1, maintenance: 1, window: 1 },
      timeoutMS: 3000
    }
  );
  const settings = doc?.support ?? defaultSupport;
  const enabled = settings.enabled && !maintenanceAt(doc?.maintenance ?? false, doc?.window);
  return { revision: doc?.revision ?? 0, enabled, ai: enabled && settings.ai && !!modelConfig() };
}
export const supportStatus: RequestHandler = async (_req, res) => {
  res.json(await status());
};

const questionSchema = z.strictObject({
  question: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .refine((value) => !sensitiveQuestion(value)),
  context: z.custom<Topic>(isTopic)
});

export const answerQuestion: RequestHandler = async (req, res) => {
  const { question, context } = questionSchema.parse(req.body);
  const config = modelConfig();
  if (!config || !(await status()).ai)
    return res.status(403).json({ error: 'AI replies are off.' });
  if (res.destroyed) return;
  const controller = new AbortController();
  res.once('close', () => controller.abort());
  try {
    const reply = await generateAnswer(config, question, context, controller.signal);
    if (!res.destroyed) res.json(reply);
  } catch {
    // Never log or relay provider errors. They may contain prompt text or headers.
    if (!res.destroyed) {
      res.locals.incidentCode = 'SUPPORT_AI_UNAVAILABLE';
      res.status(503).json({ error: 'AI unavailable. Use the local help topics.' });
    }
  }
};

// The dashboard can check connectivity before enabling public requests. Use a
// fixed question and discard the reply so this cannot act as a second chat API.
export const testModel: RequestHandler = async (req, res) => {
  z.strictObject({}).parse(req.body);
  const config = modelConfig();
  if (!config)
    return res.status(400).json({ error: 'Configure SUPPORT_AI_URL on the API server first.' });
  const controller = new AbortController();
  res.once('close', () => controller.abort());
  const start = Date.now();
  try {
    const result = await generateAnswer(
      config,
      'How do I download a QR code as a PNG?',
      'qr',
      controller.signal
    );
    if (result.topic !== 'qr') throw Error('Incorrect topic');
    if (!res.destroyed) res.json({ ok: true, elapsed: Date.now() - start });
  } catch {
    if (!res.destroyed) {
      res.locals.incidentCode = 'SUPPORT_AI_TEST_FAILED';
      res
        .status(503)
        .json({
          error:
            'Model test failed. Check the endpoint, credentials, model name and JSON support. The server allows 12 seconds for an answer.'
        });
    }
  }
};
