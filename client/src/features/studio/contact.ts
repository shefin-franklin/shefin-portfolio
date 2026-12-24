import { escapeText, fold } from '#shared/content-lines';
export const blankContact = { name: '', role: '', company: '', email: '', phone: '', website: '' };
export type Contact = typeof blankContact;
export function vcard(contact: Contact) {
  const { name, role, company, email, phone, website } = contact;
  return (
    [
      'BEGIN:VCARD',
      'VERSION:3.0',
      'FN:' + escapeText(name),
      'N:;' + escapeText(name) + ';;;',
      role.trim() && 'TITLE:' + escapeText(role),
      company.trim() && 'ORG:' + escapeText(company),
      email.trim() && 'EMAIL;TYPE=INTERNET:' + escapeText(email),
      phone.trim() && 'TEL;TYPE=CELL:' + escapeText(phone),
      website.trim() && 'URL:' + website.trim().replaceAll(/[\r\n]/g, ''),
      'END:VCARD'
    ]
      .filter(Boolean)
      .map(fold)
      .join('\r\n') + '\r\n'
  );
}
