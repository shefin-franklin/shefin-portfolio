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

const emailFont = "'Segoe UI',Arial,sans-serif";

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
</head>
<body style="margin:0;background:#ffffff;color:#141414;font-family:${emailFont}">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${preview}</div>
<div style="max-width:480px;margin:0 auto;padding:32px 20px;overflow-wrap:anywhere">
<p style="margin:0 0 16px;color:#646464;font-size:14px">${escapeHtml(brand)}</p>
<h1 style="margin:0 0 8px;font-size:22px;line-height:28px;font-weight:600">${title}</h1>
<p style="margin:0 0 18px;font-size:16px;line-height:24px">${intro}</p>
${action}
<p style="margin:20px 0 0;color:#646464;font-size:13px;line-height:20px">${footer}</p>
</div>
</body></html>`;
}

export function verificationMessage(code: string, brand?: string, deletion = false) {
  if (deletion) {
    const subject = 'Confirm account deletion';
    const intro =
      'Use this code within 10 minutes to permanently delete your account. This cannot be undone.';
    const footer =
      'Never share this code. If you did not request deletion, secure your account and sign out other devices.';
    return {
      subject,
      text: [brand ?? 'Shefin Portfolio', subject, intro, code, footer].join('\n\n'),
      html: emailFrame({
        brand: brand ?? 'Shefin Portfolio',
        title: subject,
        preview: 'Your deletion code expires in 10 minutes.',
        intro,
        action: `<p dir="ltr" style="font-size:30px;letter-spacing:4px;font-weight:600">${code}</p>`,
        footer
      })
    };
  }
  const subject = brand ? 'Verify your email' : 'Verify your Shefin Dashboard email';
  const footer = 'Never share this code. If you didn’t request it, ignore this email.';
  return {
    subject,
    text: `${subject}\n\nYour verification code is ${code}. It expires in 10 minutes.\n\n${footer}`,
    html: emailFrame({
      brand,
      title: 'Verify your email',
      preview: 'Your sign-up code expires in 10 minutes.',
      intro: 'Use this code within 10 minutes to finish signing up.',
      action: `<p dir="ltr" style="margin:0;font-size:30px;line-height:38px;letter-spacing:4px;font-weight:600;font-variant-numeric:tabular-nums">${code}</p>`,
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
    ? 'Confirm your email and set a password. This link expires in 24 hours.'
    : 'This link expires in 15 minutes. Resetting your password signs you out on all devices.';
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
<td bgcolor="#141414" style="border-radius:8px;mso-padding-alt:13px 22px">
<a href="${url}" style="display:inline-block;padding:13px 22px;font-family:${emailFont};color:#ffffff;font-size:15px;line-height:20px;font-weight:600;text-decoration:none">${setup ? 'Set password' : 'Reset password'}</a>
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
  brand?: string,
  deletion = false
) {
  await sendMessage(
    config,
    email,
    'Email verification',
    verificationMessage(code, brand, deletion)
  );
}

export let mailStatus: { at: Date; accepted: boolean } | null = null;
async function sendMessage(...args: Parameters<typeof deliver>) {
  try {
    await deliver(...args);
    mailStatus = { at: new Date(), accepted: true };
  } catch (error) {
    mailStatus = { at: new Date(), accepted: false };
    throw error;
  }
}

async function deliver(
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
  // A provider timeout may occur after acceptance. Never retry a personal reply automatically.
  const attempts = category === 'Contact reply' ? 1 : 2;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const response = await send(config.url, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
      headers: { Authorization: 'Bearer ' + config.token, 'Content-Type': 'application/json' },
      body: payload
    });
    // Retry explicit upstream outages once, keeping the same OTP.
    if (attempt + 1 < attempts && [502, 503, 504].includes(response.status)) {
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

export function sendContactReply(
  config: NonNullable<ReturnType<typeof mailtrapConfig>>,
  email: string,
  subject: string,
  message: string
) {
  const title = escapeHtml(subject);
  const footer = 'In response to your enquiry at ' + config.origin;
  return sendMessage(config, email, 'Contact reply', {
    subject,
    text: message + '\n\n' + footer,
    html: emailFrame({
      brand: 'Shefin Franklin',
      title,
      preview: title,
      intro: escapeHtml(message).replace(/\r?\n/g, '<br>'),
      action: '',
      footer: escapeHtml(footer)
    })
  });
}
