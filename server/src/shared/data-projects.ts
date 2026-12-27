import type { Entry } from './entries.ts';
export const splitEntry: Entry = {
  slug: 'split-ledger',
  title: 'SplitLedger',
  published: true,
  cover: 'tiles',
  summary:
    'Divide a group bill by shares, see who paid extra and download a repayment plan in rupees.',
  tags: 'TypeScript, React, Finance, PDF',
  demo: 'https://www.shefin.dev/tools/split',
  url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/client/src/features/studio/ledger.ts',
  content: [
    'Three friends share dinner, but only two take the taxi home. SplitLedger lets each bill have a different payer and a different set of participants.',
    '## How shares work\nGive each person one share for an even split. Use zero for someone who skipped the ride or two for someone covering a guest.',
    '## Where the extra paise go\nA ₹100 bill divided three ways leaves one paise after rounding down. The calculator gives leftover paise to the largest fractional shares, breaking ties in group order.',
    '## Settling up\nThe ledger compares what each person paid with what they owed. It pairs people who owe money with those who paid extra until all balances reach zero.',
    'Save a JSON copy to edit the trip later or download the settlement PDF to share with the group. All calculations run in the browser.'
  ].join('\n\n')
};
export const csvEntry: Entry = {
  slug: 'csv-studio',
  title: 'CSV Studio',
  published: true,
  cover: 'database',
  summary:
    'Inspect a spreadsheet export, remove duplicates and download the matching rows as CSV or JSON.',
  tags: 'TypeScript, React, Data, Papa Parse',
  demo: 'https://www.shefin.dev/tools/csv',
  url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/client/src/features/studio/csv-data.ts',
  content: [
    'A registration list can contain hundreds of rows and a few repeated entries. CSV Studio gives you a quick way to check the file before using it elsewhere.',
    '## Open the file\nThe parser detects common delimiters and checks that every record has the same number of fields. Quoted commas and multiline cells stay together.',
    '## Review the changes\nFilter across columns, trim outer spaces and compare complete rows. The duplicate count updates as you work. Reset the view to return to the original data.',
    '## Export a new copy\nThe preview shows 25 rows at a time. Downloads include every matching row in the selected order. JSON keeps identifiers such as 0012 as strings.',
    'Files stay in the browser. Closing the tab clears the workspace, so download your results first.'
  ].join('\n\n')
};
