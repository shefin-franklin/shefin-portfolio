// Training and inference must tokenize words the same way. Keep identifiers
// such as Next.js searchable even when visitors omit the punctuation.
const stop = new Set(
  'a an the for it he his she him i me my you your is are in on of by and with at to this that please can could do does did any from has have how which what show tell about where there using use more'.split(
    ' '
  )
);
export function words(text: string) {
  const tokens =
    text
      .normalize('NFKC')
      .toLowerCase()
      .replace(/['’]s\b/g, '')
      .replace(/\.js\b/g, 'js')
      .match(/[\p{L}\p{N}]+/gu) ?? [];
  return [...new Set(tokens.filter((word) => !stop.has(word)))];
}
