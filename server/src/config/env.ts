export const production = process.env.NODE_ENV === 'production';
export const origin = process.env.APP_ORIGIN?.trim().replace(/\/$/, '');
if (production && (!origin?.startsWith('https://') || new URL(origin).origin !== origin))
  throw Error('Set APP_ORIGIN to the HTTPS frontend origin without a trailing slash');
