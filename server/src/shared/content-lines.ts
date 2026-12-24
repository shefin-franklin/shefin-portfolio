export function escapeText(s: string) {
  return s
    .trim()
    .replaceAll('\\', '\\\\')
    .replaceAll(/\r\n?|\n/g, '\\n')
    .replaceAll(/[,;]/g, '\\$&');
}
// iCalendar and vCard lines fold at 75 octets, including the space on continuation lines.
export function fold(s: string) {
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

export function validPhone(value: string) {
  const phone = value.trim();
  const count = phone.replace(/\D/g, '').length;
  return /^\+?[0-9 ()-][0-9 ().-]*$/.test(phone) && count >= 5 && count <= 15;
}
