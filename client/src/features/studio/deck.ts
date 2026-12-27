import { z } from 'zod';
import { readCsv } from './csv-data.ts';
const card = z.object({
  question: z.string().trim().min(1).max(400),
  answer: z.string().trim().min(1).max(1200)
});
export type Card = z.infer<typeof card>;
export function validateCards(value: unknown) {
  const result = z.array(card).min(1).max(200).safeParse(value);
  if (!result.success)
    throw Error(
      'Use 1–200 cards with a question up to 400 characters and an answer up to 1,200 characters.'
    );
  const seen = new Set<string>();
  for (const c of result.data) {
    const key = c.question.toLowerCase().replace(/\s+/g, ' ');
    if (seen.has(key)) throw Error('Duplicate question: ' + c.question.slice(0, 60));
    seen.add(key);
  }
  return result.data;
}
export function importDeck(raw: string, json: boolean) {
  if (json) {
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      throw Error('Choose a valid JSON deck.');
    }
    return validateCards(data);
  }
  const { columns, rows } = readCsv(raw);
  const headers = columns.map((c) => c.toLowerCase());
  if (headers.length !== 2 || !headers.includes('question') || !headers.includes('answer'))
    throw Error('Use exactly two columns headed question and answer.');
  return validateCards(
    rows.map((row) => ({
      question: row[headers.indexOf('question')],
      answer: row[headers.indexOf('answer')]
    }))
  );
}
export function practiceOrder(cards: Card[], shuffle: boolean) {
  const list = cards.slice();
  if (shuffle)
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
  return list;
}
