import {
  IconAddressBook,
  IconLink,
  IconLayersLinked,
  IconMail,
  IconMapPin,
  IconMessage,
  IconPhone,
  IconSocial,
  IconTextSize,
  IconWifi,
  IconPlus,
  IconTrash,
  IconEye,
  IconEyeOff
} from '@tabler/icons-react';
import { Locked } from './locked';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { networks, type Kind, type Destination, type Fields } from '#shared/qr-payload';
import s from './studio.module.css';

const icons = {
  Link: IconLink,
  Text: IconTextSize,
  Contact: IconAddressBook,
  Phone: IconPhone,
  Email: IconMail,
  SMS: IconMessage,
  'Wi-Fi': IconWifi,
  Social: IconSocial,
  'Multi-link': IconLayersLinked,
  Location: IconMapPin
} satisfies Record<Kind, typeof IconLink>;

export function Content({
  advanced,
  kind,
  choose,
  fields,
  change,
  links,
  setLinks
}: {
  advanced: boolean;
  kind: Kind;
  choose: (kind: Kind) => void;
  fields: Fields;
  change: (key: string, value: string) => void;
  links: Destination[];
  setLinks: (links: Destination[]) => void;
}) {
  const [reveal, setReveal] = useState(false);
  function input(key: string, label: string, placeholder: string, type = 'text') {
    return (
      <label>
        {label}
        <Input
          type={type}
          autoComplete='off'
          placeholder={placeholder}
          value={fields[key] ?? ''}
          onChange={(e) => change(key, e.target.value)}
        />
      </label>
    );
  }
  function area(key: string, label: string, placeholder: string) {
    return (
      <label>
        {label}
        <Textarea
          rows={3}
          placeholder={placeholder}
          value={fields[key] ?? ''}
          onChange={(e) => change(key, e.target.value)}
        />
      </label>
    );
  }
  const phone = input('phone', 'Phone number', '+1 555 010 1234', 'tel');
  const email = input('email', 'Email address', 'name@example.com', 'email');
  const url = input('url', 'Website URL', 'https://example.com', 'url');
  function editLink(index: number, patch: Partial<Destination>) {
    setLinks(links.map((link, i) => (i === index ? { ...link, ...patch } : link)));
  }
  function editor() {
    switch (kind) {
      case 'Link':
        return url;
      case 'Text':
        return (
          <>
            {area('text', 'Text', 'Type or paste your text')}
            {!advanced && (
              <p>
                Plain text is stored in the image. Some cameras offer a web search. Sign in for a
                copyable message page.
              </p>
            )}
          </>
        );
      case 'Phone':
        return phone;
      case 'Email':
        return (
          <>
            {email}
            {input('subject', 'Subject (optional)', 'Subject')}
            {area('body', 'Message (optional)', 'Write an email')}
          </>
        );
      case 'SMS':
        return (
          <>
            {phone}
            {area('body', 'Message (optional)', 'Write a text message')}
          </>
        );
      case 'Contact':
        return (
          <>
            <div className={s.pair}>
              {input('first', 'First name', 'First name')}
              {input('last', 'Last name', 'Last name')}
            </div>
            {input('company', 'Organisation', 'Company or team')}
            <div className={s.pair}>
              {phone}
              {email}
            </div>
            {url}
            <p>Only a name is required. Scanning opens a vCard to save as a contact.</p>
          </>
        );
      case 'Location':
        return (
          <>
            {input('place', 'Place or address', 'Landmark, address or coordinates')}
            <p>Opens a search in Google Maps.</p>
          </>
        );
      case 'Social':
        return (
          <>
            <label htmlFor='qr-platform'>
              Platform
              <NativeSelect
                id='qr-platform'
                value={fields.network || 'Instagram'}
                onChange={(e) => {
                  change('network', e.target.value);
                  change('handle', '');
                }}
              >
                {Object.keys(networks).map((network) => (
                  <NativeSelectOption key={network}>{network}</NativeSelectOption>
                ))}
              </NativeSelect>
            </label>
            {fields.network === 'WhatsApp'
              ? input('handle', 'WhatsApp number', 'Include country code', 'tel')
              : input('handle', 'Username or profile URL', '@username')}
          </>
        );
      case 'Wi-Fi':
        return (
          <>
            {input('ssid', 'Network name (SSID)', 'Network name')}
            <label htmlFor='qr-security'>
              Security
              <NativeSelect
                id='qr-security'
                value={fields.security || 'WPA'}
                onChange={(e) => {
                  change('security', e.target.value);
                  if (e.target.value === 'nopass') change('password', '');
                  setReveal(false);
                }}
              >
                <NativeSelectOption value='WPA'>WPA / WPA2</NativeSelectOption>
                <NativeSelectOption value='WEP'>WEP</NativeSelectOption>
                <NativeSelectOption value='nopass'>Open network</NativeSelectOption>
              </NativeSelect>
            </label>
            {fields.security !== 'nopass' && (
              <div className={s.password}>
                {input('password', 'Password', 'Network password', reveal ? 'text' : 'password')}
                <Button
                  size='icon'
                  variant='ghost'
                  aria-label={reveal ? 'Hide password' : 'Show password'}
                  onClick={() => setReveal(!reveal)}
                >
                  {reveal ? <IconEyeOff /> : <IconEye />}
                </Button>
              </div>
            )}
            <label className={s.check}>
              <input
                type='checkbox'
                checked={!!fields.hidden}
                onChange={(e) => change('hidden', e.target.checked ? 'true' : '')}
              />
              Hidden network
            </label>
            <p>Anyone with this QR code can read the network credentials.</p>
          </>
        );
      case 'Multi-link':
        if (!advanced) return <p>Sign in to share up to ten HTTPS links in a single code.</p>;
        return (
          <>
            {links.map((link, i) => (
              <div className={s.linkRow} key={i}>
                <Input
                  maxLength={60}
                  aria-label={'Label ' + (i + 1)}
                  placeholder='Label'
                  value={link.label}
                  onChange={(e) => editLink(i, { label: e.target.value })}
                />
                <Input
                  type='url'
                  aria-label={'URL ' + (i + 1)}
                  placeholder='https://example.com'
                  value={link.url}
                  onChange={(e) => editLink(i, { url: e.target.value })}
                />
                <Button
                  size='icon'
                  variant='ghost'
                  disabled={links.length <= 2}
                  aria-label={'Remove link ' + (i + 1)}
                  onClick={() => setLinks(links.filter((_, index) => index !== i))}
                >
                  <IconTrash />
                </Button>
              </div>
            ))}
            <Button
              variant='outline'
              disabled={links.length >= 10}
              onClick={() => setLinks([...links, { label: '', url: '' }])}
            >
              <IconPlus />
              Add link
            </Button>
            <p>Use HTTPS addresses. Scanning opens a list of destinations to choose from.</p>
          </>
        );
    }
  }
  return (
    <>
      <div className={s.kinds} role='group' aria-label='QR content type'>
        {(Object.keys(icons) as Kind[]).map((key) => {
          const Icon = icons[key];
          if (key === 'Multi-link' && !advanced)
            return (
              <Locked
                key={key}
                className={s.lockedKind}
                feature={key}
                description='Share two to ten HTTPS destinations in one code. Visitors choose which link to open.'
              >
                <Icon size={22} stroke={1.65} aria-hidden />
                {key}
              </Locked>
            );
          return (
            <button
              type='button'
              key={key}
              aria-pressed={key === kind}
              onClick={() => {
                choose(key);
                setReveal(false);
              }}
            >
              <Icon size={22} stroke={1.65} aria-hidden />
              {key}
            </button>
          );
        })}
      </div>
      <div className={s.fields}>{editor()}</div>
    </>
  );
}
