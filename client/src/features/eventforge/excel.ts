import { zipSync, strToU8 } from 'fflate';
function column(index: number) {
  let result = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26))
    result = String.fromCharCode(65 + ((n - 1) % 26)) + result;
  return result;
}
const xml = (v: string) =>
  v.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
// All attendee content uses inline string cells, including values beginning with "=".
export function workbook(rows: string[][]) {
  const base = 'http://schemas.openxmlformats.org/';
  const ns = base + 'spreadsheetml/2006/main',
    rel = base + 'officeDocument/2006/relationships';
  const relationships = (type: string, path: string) =>
    strToU8(
      '<Relationships xmlns="' +
        base +
        'package/2006/relationships"><Relationship Id="rId1" Type="' +
        rel +
        '/' +
        type +
        '" Target="' +
        path +
        '"/></Relationships>'
    );
  const cells = rows
    .map(
      (row, i) =>
        '<row r="' +
        (i + 1) +
        '">' +
        row
          .map(
            (cell, j) =>
              '<c r="' +
              column(j) +
              (i + 1) +
              '" t="inlineStr"><is><t xml:space="preserve">' +
              xml(cell) +
              '</t></is></c>'
          )
          .join('') +
        '</row>'
    )
    .join('');
  return zipSync({
    '[Content_Types].xml': strToU8(
      '<Types xmlns="' +
        base +
        'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'
    ),
    '_rels/.rels': relationships('officeDocument', 'xl/workbook.xml'),
    'xl/workbook.xml': strToU8(
      '<workbook xmlns="' +
        ns +
        '" xmlns:r="' +
        rel +
        '"><sheets><sheet name="Attendees" sheetId="1" r:id="rId1"/></sheets></workbook>'
    ),
    'xl/_rels/workbook.xml.rels': relationships('worksheet', 'worksheets/sheet1.xml'),
    'xl/worksheets/sheet1.xml': strToU8(
      '<worksheet xmlns="' +
        ns +
        '"><cols><col min="1" max="20" width="28" customWidth="1"/></cols><sheetData>' +
        cells +
        '</sheetData></worksheet>'
    )
  });
}
