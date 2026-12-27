import type { Definition, Entry } from '#shared/forms';
import { workbook } from '../eventforge/excel';
import { exportData } from '../studio/csv-data';
import { Sheet, publish } from '../studio/press';
import { download } from '../studio/files';
import { text } from './api';

export async function report(d: Definition, rows: Entry[], type: 'PDF' | 'Excel' | 'CSV') {
  const columns = [
    'Submitted (UTC)',
    'Name',
    'Email',
    'Score',
    'Certificate',
    ...d.questions.map((q, i) => i + 1 + '. ' + q.label)
  ];
  const data = rows.map((r) => [
    r.at,
    r.name,
    r.email,
    r.total ? r.score + '/' + r.total : '',
    r.certificate ? location.origin + '/tools/certificates/verify/' + r.certificate : '',
    ...d.questions.map((q) => text(r.answers[q.id]))
  ]);
  if (type === 'CSV')
    return download(
      'responses.csv',
      new Blob([exportData(columns, data, false)], { type: 'text/csv;charset=utf-8' })
    );
  if (type === 'Excel')
    return download(
      'responses.xlsx',
      new Blob([new Uint8Array(workbook([columns, ...data]))], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      })
    );
  const pages: Sheet[] = [];
  for (let i = 0; i < data.length; i += 20) {
    const p = new Sheet(595, 842);
    pages.push(p);
    p.box(0, 0, 595, 120, '#133f3c');
    p.text('FORMFORGE    /    RESPONSE REPORT', 32, 24, 500, 10, {
      font: 'bold',
      color: '#a5dfcb'
    });
    p.text(d.title, 32, 48, 530, 21, { font: 'bold', color: '#ffffff', lines: 2 });
    p.text(
      data.length + ' matching responses    /    ' + new Date().toISOString().slice(0, 10),
      32,
      137,
      530,
      10
    );
    const layout = [
      [32, 132],
      [174, 207],
      [390, 116],
      [517, 48]
    ];
    function line(cells: string[], y: number, header = false) {
      cells.forEach((cell, k) =>
        p.text(cell, layout[k][0], y, layout[k][1], header ? 9 : 10, {
          font: header ? 'bold' : 'sans',
          lines: 2
        })
      );
    }
    line(['NAME', 'EMAIL', 'SUBMITTED (UTC)', 'SCORE'], 168, true);
    data.slice(i, i + 20).forEach(([time, name, email, score], j) => {
      const y = 190 + j * 30;
      if (j % 2 === 0) p.box(24, y, 547, 30, '#eff6f4');
      line([name, email, time.slice(0, 16).replace('T', ' '), score || '—'], y + 5);
    });
    p.rule(32, 802, 530);
    p.text(
      'FormForge    /    ' + pages.length + ' of ' + Math.ceil(data.length / 20),
      32,
      810,
      530,
      9
    );
  }
  download('responses.pdf', await publish(d.title, pages));
}
