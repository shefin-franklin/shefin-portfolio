'use client';
import { useEffect, useRef, useState } from 'react';
import { validPhone } from '#shared/content-lines';
import { Field, useTask } from './ui';
import { download, toBlob, zip } from './files';
import { qr } from './qr';
import { blankContact, vcard } from './contact';
import s from './studio.module.css';

const bytes = async (canvas: HTMLCanvasElement) =>
  new Uint8Array(await (await toBlob(canvas)).arrayBuffer());
const colours = { Midnight: '#142344', Forest: '#103e35', Plum: '#481f43', Slate: '#283440' };
export default function Card() {
  const [contact, setContact] = useState(blankContact);
  const [theme, setTheme] = useState<keyof typeof colours>('Midnight');
  const ref = useRef<HTMLCanvasElement>(null);
  const { run, busy, status } = useTask();
  const data = vcard(contact);
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    ctx.fillStyle = colours[theme];
    ctx.fillRect(0, 0, 1600, 900);
    ctx.fillStyle = '#a7f1de';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(contact.company.toUpperCase() || 'CONTACT', 100, 135, 890);
    ctx.fillRect(100, 183, 88, 7);
    ctx.fillStyle = 'white';
    ctx.font = 'bold 88px sans-serif';
    ctx.fillText(contact.name || 'Your name', 100, 342, 885);
    ctx.font = '42px sans-serif';
    ctx.fillText(contact.role, 100, 422, 885);
    ctx.font = '38px sans-serif';
    [contact.phone, contact.email, contact.website]
      .filter(Boolean)
      .forEach((line, i) => ctx.fillText(line, 100, 610 + i * 80, 880));
    ctx.drawImage(qr(data, 460), 1040, 185);
    ctx.textAlign = 'center';
    ctx.font = '32px sans-serif';
    ctx.fillText('Scan to save contact', 1270, 712);
    ctx.textAlign = 'start';
  }, [contact, theme, data]);
  async function save(format: string) {
    if (!contact.name.trim() || !(contact.phone.trim() || contact.email || contact.website))
      throw Error('Enter your name and at least one contact method.');
    if (contact.phone.trim() && !validPhone(contact.phone))
      throw Error('Use a phone number with 5–15 digits and an optional leading +.');
    if (
      contact.website &&
      (!/^https?:\/\//i.test(contact.website) ||
        !URL.canParse(contact.website) ||
        new URL(contact.website).username ||
        new URL(contact.website).password)
    )
      throw Error('Use an HTTP or HTTPS website without login credentials.');
    if (format === 'zip') {
      await zip('contact-kit.zip', {
        'contact.vcf': new TextEncoder().encode(data),
        'business-card.png': await bytes(ref.current!),
        'contact-qr.png': await bytes(qr(data, 1200))
      });
      return 'Card, QR code and contact downloaded.';
    }
    if (format === 'vcf')
      download('contact.vcf', new Blob([data], { type: 'text/vcard;charset=utf-8' }));
    else if (format === 'qr') download('contact-qr.png', await toBlob(qr(data, 1200)));
    else download('business-card.png', await toBlob(ref.current!));
  }
  return (
    <form
      className={s.grid}
      onSubmit={(e) => {
        e.preventDefault();
        const button = (e.nativeEvent as SubmitEvent).submitter;
        void run(() => save(button instanceof HTMLButtonElement ? button.value : 'png'));
      }}
    >
      <div className={s.panel}>
        <h2>Contact details</h2>
        {(
          [
            ['name', 'Full name', 'text'],
            ['role', 'Job title', 'text'],
            ['company', 'Organisation', 'text'],
            ['phone', 'Phone', 'tel'],
            ['email', 'Email', 'email'],
            ['website', 'Website', 'url']
          ] as const
        ).map(([key, label, type]) => (
          <Field
            key={key}
            label={label}
            type={type}
            required={key === 'name'}
            maxLength={key === 'website' ? 120 : 70}
            placeholder={key === 'website' ? 'https://example.com' : undefined}
            pattern={key === 'phone' ? '[+0-9 .\\(\\)\\-]{5,40}' : undefined}
            value={contact[key]}
            onValue={(v) => setContact({ ...contact, [key]: v })}
          />
        ))}
      </div>
      <div className={s.panel}>
        <h2>Card preview</h2>
        <div className={s.preview}>
          <canvas
            ref={ref}
            width={1600}
            height={900}
            aria-label='Business card with a contact QR code'
          />
        </div>
        <label>
          Colour
          <select value={theme} onChange={(e) => setTheme(e.target.value as keyof typeof colours)}>
            {Object.keys(colours).map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <p>The QR code contains the contact details above. Anyone with the image can save them.</p>
        <div className={s.actions}>
          <button className={s.primary} disabled={busy} value='png'>
            Download card
          </button>
          <button disabled={busy} value='zip'>
            Download all as ZIP
          </button>
          <button disabled={busy} value='vcf'>
            Save vCard
          </button>
          <button disabled={busy} value='qr'>
            Download QR
          </button>
        </div>
        {status}
      </div>
    </form>
  );
}
