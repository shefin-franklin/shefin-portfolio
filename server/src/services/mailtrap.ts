import { z } from 'zod';

const sender = z.email();
export function mailtrapConfig({
  MAILTRAP_API_TOKEN,
  MAIL_FROM,
  MAILTRAP_INBOX_ID,
  APP_ORIGIN,
  NODE_ENV
}: NodeJS.ProcessEnv) {
  const token = MAILTRAP_API_TOKEN?.trim().replace(/^Bearer\s+/i, '');
  const raw = MAIL_FROM?.trim();
  const from = raw?.match(/^[^<>\r\n]*<([^<>]+)>$/)?.[1]?.trim() ?? raw;
  const inbox = MAILTRAP_INBOX_ID?.trim();
  const origin =
    APP_ORIGIN?.trim().replace(/\/$/, '') ||
    (NODE_ENV === 'production' ? undefined : 'http://localhost:3000');
  if (
    !token ||
    !from ||
    !sender.safeParse(from).success ||
    !origin ||
    !URL.canParse(origin) ||
    new URL(origin).origin !== origin ||
    !/^https?:\/\//.test(origin)
  )
    return null;
  if (inbox && !/^\d+$/.test(inbox)) throw Error('MAILTRAP_INBOX_ID must be numeric');
  return {
    token,
    sandbox: !!inbox,
    from,
    origin,
    url: inbox
      ? 'https://sandbox.api.mailtrap.io/api/send/' + inbox
      : 'https://send.api.mailtrap.io/api/send'
  };
}

// Match the dashboard's dark Zen palette and keep a fallback for clients without web fonts.
const emailFont = "'Inter Variable',Inter,'Segoe UI',Arial,sans-serif";

function emailFrame({
  brand = 'Shefin Dashboard',
  title,
  preview,
  intro,
  action,
  footer
}: Record<'title' | 'preview' | 'intro' | 'action' | 'footer', string> & { brand?: string }) {
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<meta name="color-scheme" content="dark">
<style>
@font-face {
  font-family:'Inter Variable';
  src:local('Inter Variable'),url('https://cdn.jsdelivr.net/npm/@fontsource-variable/inter@5.3.0/files/inter-latin-wght-normal.woff2') format('woff2');
  font-weight:100 900;
  font-display:swap;
}
</style></head>
<body style="margin:0;background:#141414">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${preview}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#141414">
<tr><td align="center" style="padding:40px 22px">
<!--[if mso]><table role="presentation" width="460"><tr><td><![endif]-->
<div style="max-width:460px;text-align:left;font-family:${emailFont};color:#e9e3da">
<p style="margin:0 0 24px;color:#b6b0a6;font-size:14px;font-weight:600">${brand.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</p>
<h1 style="margin:0 0 10px;font-size:24px;line-height:30px;letter-spacing:-.5px;font-weight:600">${title}</h1>
<p style="margin:0 0 20px;font-size:15px;line-height:23px">${intro}</p>
${action}
<p style="margin:24px 0 0;color:#b6b0a6;font-size:13px;line-height:20px">${footer}</p>
</div>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
}

export function verificationMessage(code: string, brand?: string) {
  const subject = brand ? 'Verify your email' : 'Verify your Shefin Dashboard email';
  const footer = 'Never share this code. If you didn’t request it, ignore this email.';
  return {
    subject,
    text: `${subject}\n\nYour verification code is ${code}. It expires in 10 minutes.\n\n${footer}`,
    html: emailFrame({
      brand,
      title: 'Verify your email',
      preview: 'Your sign-up code expires in 10 minutes.',
      intro: 'Enter this code to finish signing up. It expires in 10 minutes.',
      action: `<p dir="ltr" style="margin:0;font-size:34px;line-height:42px;letter-spacing:5px;font-weight:600;font-variant-numeric:tabular-nums">${code}</p>`,
      footer
    })
  };
}

export function resetMessage(
  origin: string,
  code: string,
  application?: { id: string; name: string },
  setup = false
) {
  const link = new URL(application ? '/apps/' + application.id + '/reset' : '/auth/reset', origin);
  link.hash = code;
  const url = link.href;
  const subject = setup
    ? 'Set up your password'
    : application
      ? 'Reset your password'
      : 'Reset your Shefin Dashboard password';
  const intro = setup
    ? 'Confirm this email address and choose a password to access your account. This one-time link expires in 24 hours.'
    : 'This one-time link expires in 15 minutes. Changing your password signs you out on every device.';
  const footer = setup
    ? 'If you weren’t expecting this invitation, ignore this email.'
    : 'If you didn’t request a password reset, ignore this email.';
  return {
    subject,
    text: [subject, intro, url, footer].join('\n\n'),
    html: emailFrame({
      brand: application?.name,
      title: setup ? 'Set up your password' : 'Reset your password',
      preview: setup
        ? 'Confirm your email and choose a password.'
        : 'Your reset link expires in 15 minutes.',
      intro,
      action: `<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td bgcolor="#d2cebf" style="border-radius:8px;mso-padding-alt:13px 22px">
<a href="${url}" style="display:inline-block;padding:13px 22px;font-family:${emailFont};color:#232323;font-size:15px;line-height:20px;font-weight:600;text-decoration:none">${setup ? 'Set password' : 'Reset password'}</a>
</td></tr></table>`,
      footer
    })
  };
}

export async function sendReset(
  config: NonNullable<ReturnType<typeof mailtrapConfig>>,
  email: string,
  code: string,
  send = fetch,
  application?: { id: string; name: string }
) {
  await sendMessage(
    config,
    email,
    'Password recovery',
    resetMessage(config.origin, code, application),
    send
  );
}

export async function sendVerification(
  config: NonNullable<ReturnType<typeof mailtrapConfig>>,
  email: string,
  code: string,
  brand?: string
) {
  await sendMessage(config, email, 'Email verification', verificationMessage(code, brand));
}

async function sendMessage(
  config: NonNullable<ReturnType<typeof mailtrapConfig>>,
  email: string,
  category: string,
  message: ReturnType<typeof resetMessage>,
  send = fetch
) {
  const payload = JSON.stringify({
    from: { email: config.from, name: 'Shefin Dashboard' },
    to: [{ email }],
    category,
    ...message
  });
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await send(config.url, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
      headers: { Authorization: 'Bearer ' + config.token, 'Content-Type': 'application/json' },
      body: payload
    });
    // Retry explicit upstream outages once, keeping the same OTP.
    if (attempt === 0 && [502, 503, 504].includes(response.status)) {
      await response.body?.cancel();
      await new Promise((resolve) => setTimeout(resolve, 500));
      continue;
    }
    if (!response.ok || (await response.json()).success !== true)
      throw new MailDeliveryError(response.status);
    return;
  }
}

export class MailDeliveryError extends Error {
  status: number;
  constructor(status: number) {
    super('Mailtrap rejected message');
    this.status = status;
  }
}

const escapeHtml = (value: string) =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export async function sendAccountMail(
  config: NonNullable<ReturnType<typeof mailtrapConfig>>,
  email: string,
  app: { id: string; name: string } | undefined,
  content: { code: string } | { subject: string; message: string }
) {
  if ('code' in content)
    return sendMessage(
      config,
      email,
      'Account setup',
      resetMessage(config.origin, content.code, app, true)
    );
  const title = escapeHtml(content.subject);
  const brand = app?.name ?? 'Portfolio';
  return sendMessage(config, email, 'Account message', {
    subject: content.subject,
    text: [brand, content.subject, content.message].join('\n\n'),
    html: emailFrame({
      brand,
      title,
      preview: title,
      intro: escapeHtml(content.message).replace(/\r?\n/g, '<br>'),
      action: '',
      footer: 'Sent by your account administrator.'
    })
  });
}
