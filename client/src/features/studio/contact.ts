export const blankContact = { name: '', role: '', company: '', email: '', phone: '', website: '' };
export type Contact = typeof blankContact;
function escapeText(s: string) {
  return s
    .trim()
    .replaceAll('\\', '\\\\')
    .replaceAll(/\r\n?|\n/g, '\\n')
    .replaceAll(/[,;]/g, '\\$&');
}
// vCard lines fold at 75 octets, including the space on continuation lines.
function fold(s: string) {
  const encoder = new TextEncoder();
  let bytes = 0,
    result = '';
  for (const c of s) {
    const n = encoder.encode(c).length;
    if (bytes + n > 75) {
      result += '\r\n ';
      bytes = 1;
    }
    result += c;
    bytes += n;
  }
  return result;
}
export function vcard(contact: Contact) {
  const { name, role, company, email, phone, website } = contact;
  return (
    [
      'BEGIN:VCARD',
      'VERSION:3.0',
      'FN:' + escapeText(name),
      'N:;' + escapeText(name) + ';;;',
      role && 'TITLE:' + escapeText(role),
      company && 'ORG:' + escapeText(company),
      email && 'EMAIL;TYPE=INTERNET:' + escapeText(email),
      phone && 'TEL;TYPE=CELL:' + escapeText(phone),
      website && 'URL:' + website.trim().replaceAll(/[\r\n]/g, ''),
      'END:VCARD'
    ]
      .filter(Boolean)
      .map(fold)
      .join('\r\n') + '\r\n'
  );
}
