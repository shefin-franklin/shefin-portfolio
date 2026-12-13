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
  title,
  preview,
  intro,
  action,
  detail,
  footer
}: Record<'title' | 'preview' | 'intro' | 'action' | 'detail' | 'footer', string>) {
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
body,table,td,a {font-family:${emailFont}}
@media only screen and (max-width:480px) {
  .outer {padding:16px 10px !important}
  .panel {padding:24px 20px !important}
  h1 {font-size:23px !important;line-height:34px !important}
  .code {font-size:32px !important;letter-spacing:5px !important}
}
</style></head>
<body style="margin:0;padding:0;background:#141414;font-family:${emailFont}">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${preview}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#141414">
<tr><td class="outer" align="center" style="padding:48px 12px">
<!--[if mso]><table role="presentation" width="552"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#1c1c1c" style="max-width:552px;table-layout:fixed;border:1px solid #2c2c2c;border-radius:12px">
<tr><td align="center" style="padding:34px 0 0">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td aria-hidden="true" width="30" height="30" align="center" bgcolor="#d2cebf" style="color:#363636;border-radius:8px;font-size:18px;font-weight:600">⌘</td>
<td style="font-family:${emailFont};padding-left:9px;color:#e9e3da;font-size:16px;font-weight:600;letter-spacing:-.4px">Shefin Dashboard</td>
</tr></table>
</td></tr>
<tr><td class="panel" align="center" style="font-family:${emailFont};padding:32px 48px;text-align:center;color:#e9e3da">
<h1 style="font-size:28px;line-height:36px;font-weight:600;letter-spacing:-1px;margin:0 0 14px">${title}</h1>
<p style="margin:0 0 24px;color:#a59f95;font-size:16px;line-height:25px">${intro}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed"><tr>
${action}
</tr></table>
<div style="margin-top:14px;color:#a59f95;font-size:14px;line-height:22px;text-align:center">${detail}</div>
</td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px">
<tr><td align="center" style="font-family:${emailFont};padding:20px 16px;color:#a59f95;font-size:13px;line-height:20px">
${footer}
</td></tr></table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
}

export function verificationMessage(code: string) {
  const subject = 'Verify your Shefin Dashboard email';
  const warning = 'Never share this code. If you didn’t request it, you can ignore this email.';
  return {
    subject,
    text:
      subject +
      '\n\nYour verification code is ' +
      code +
      '. It expires in 10 minutes.\n\n' +
      warning,
    html: emailFrame({
      title: 'Verify your email',
      preview: 'Your one-time sign-up code expires in 10 minutes.',
      intro: 'Enter this one-time code on the sign-up screen to finish creating your account.',
      action: `<td class="code" dir="ltr" align="center" bgcolor="#141414" style="font-family:${emailFont};padding:20px 0 20px 8px;border:1px solid #363636;border-radius:8px;color:#e9e3da;font-size:36px;line-height:46px;font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:8px">${code}</td>`,
      detail: 'Expires in <strong>10 minutes</strong>. Use the most recent code.',
      footer: warning
    })
  };
}

export function resetMessage(origin: string, code: string) {
  const link = new URL('/auth/reset', origin);
  link.hash = code;
  const url = link.href;
  const subject = 'Reset your Shefin Dashboard password';
  return {
    subject,
    text: [
      subject,
      'Use this link within 15 minutes to choose a new password:',
      url,
      'The link works once. Resetting your password signs you out on every device.',
      'If you didn’t request a password reset, you can ignore this email.'
    ].join('\n\n'),
    html: emailFrame({
      title: 'Reset your password',
      preview: 'Your one-time password reset link expires in 15 minutes.',
      intro:
        'Choose a new password for your Shefin Dashboard account. This will sign you out on every device.',
      action: `<td align="center" bgcolor="#d2cebf" style="border-radius:8px;mso-padding-alt:16px 12px">
        <a href="${url}" style="font-family:${emailFont};display:block;padding:16px 12px;color:#363636;font-size:16px;line-height:20px;font-weight:600;text-decoration:none">Reset password</a>
      </td>`,
      detail: `This one-time link expires in <strong>15 minutes</strong>.
      <div style="margin-top:26px;padding-top:20px;border-top:1px solid #2c2c2c;text-align:left">
        If the button doesn’t work, copy this link into your browser.
        <a href="${url}" style="display:block;margin-top:6px;word-break:break-all;overflow-wrap:anywhere;color:#d2cebf;font-size:13px;line-height:19px">${url}</a>
      </div>`,
      footer: 'Didn’t request a reset? Ignore this email. Your password will stay the same.'
    })
  };
}

export async function sendReset(
  config: NonNullable<ReturnType<typeof mailtrapConfig>>,
  email: string,
  code: string,
  send = fetch
) {
  await sendMessage(config, email, 'Password recovery', resetMessage(config.origin, code), send);
}

export async function sendVerification(
  config: NonNullable<ReturnType<typeof mailtrapConfig>>,
  email: string,
  code: string
) {
  await sendMessage(config, email, 'Email verification', verificationMessage(code));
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
