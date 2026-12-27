// The print presets use 300 pixels per inch. Canvas encoders normally write 96.
// PNG pHYs stores 11,811 pixels per metre on each axis plus its CRC.
const density = new Uint8Array([
  0, 0, 0, 9, 112, 72, 89, 115, 0, 0, 46, 35, 0, 0, 46, 35, 1, 120, 165, 63, 118
]);
export async function printDensity(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const view = new DataView(bytes.buffer);
  if (blob.type === 'image/jpeg' && view.getUint16(0) === 0xffd8) {
    if (view.getUint16(2) === 0xffe0 && view.getUint32(6) === 0x4a464946) {
      bytes[13] = 1;
      view.setUint16(14, 300);
      view.setUint16(16, 300);
      return new Blob([bytes], { type: blob.type });
    }
    // Some browsers omit the JFIF header entirely.
    const header = new Uint8Array([
      255, 224, 0, 16, 74, 70, 73, 70, 0, 1, 1, 1, 1, 44, 1, 44, 0, 0
    ]);
    return new Blob([blob.slice(0, 2), header, blob.slice(2)], { type: blob.type });
  }
  if (blob.type === 'image/png' && view.getUint32(0) === 0x89504e47) {
    // Insert after IHDR and discard an existing density chunk before IDAT.
    const parts: BlobPart[] = [blob.slice(0, 33), density];
    let start = 33;
    for (let offset = 33; offset + 12 <= bytes.length; offset += 12 + view.getUint32(offset)) {
      const type = view.getUint32(offset + 4);
      if (type === 0x49444154) break;
      if (type === 0x70485973) {
        parts.push(blob.slice(start, offset));
        start = offset + 12 + view.getUint32(offset);
      }
    }
    return new Blob([...parts, blob.slice(start)], { type: blob.type });
  }
  throw Error('Unable to set the print resolution.');
}
