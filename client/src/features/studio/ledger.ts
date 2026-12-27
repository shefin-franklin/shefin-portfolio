import { z } from 'zod';
const name = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .regex(/^[^\p{Cc}]*$/u);
const expense = z.object({
  label: name,
  amount: z
    .string()
    .regex(/^\d{1,7}(?:\.\d{1,2})?$/)
    .refine((v) => Number(v) > 0),
  payer: z.int().min(0),
  weights: z.array(z.int().min(0).max(99)).min(2).max(20)
});
const schema = z.object({
  people: z.array(name).min(2).max(20),
  expenses: z.array(expense).max(200)
});
export type Ledger = z.infer<typeof schema>;
export type Expense = z.infer<typeof expense>;
export function validateLedger(input: unknown) {
  const result = schema.safeParse(input);
  if (!result.success)
    throw Error(
      'Use 2–20 names, up to 200 expenses, positive amounts with at most two decimals and whole shares from 0 to 99.'
    );
  const { people, expenses } = result.data;
  if (new Set(people.map((v) => v.toLowerCase())).size !== people.length)
    throw Error('Use a distinct name for each person.');
  if (
    expenses.some(
      (e) =>
        e.payer >= people.length || e.weights.length !== people.length || !e.weights.some(Boolean)
    )
  )
    throw Error('Choose a payer and at least one person to share each expense.');
  return result.data;
}
export function settle(input: Ledger) {
  const { people, expenses } = validateLedger(input);
  const balances = people.map((name) => ({ name, paid: 0, share: 0, net: 0 }));
  let total = 0;
  for (const { payer, weights, amount } of expenses) {
    const [whole, fraction = ''] = amount.split('.');
    const value = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
    total += value;
    balances[payer].paid += value;
    const sum = weights.reduce((a, b) => a + b, 0);
    // Largest remainders receive the leftover paise, with stable ties in group order.
    const portions = weights
      .map((weight, i) => ({
        i,
        base: Math.floor((value * weight) / sum),
        remainder: (value * weight) % sum
      }))
      .toSorted((a, b) => b.remainder - a.remainder);
    const extra = value - portions.reduce((a, b) => a + b.base, 0);
    portions.forEach(({ i, base }, j) => (balances[i].share += base + Number(j < extra)));
  }
  for (const b of balances) b.net = b.paid - b.share;
  const debt = balances
    .filter((b) => b.net < 0)
    .map((b) => ({ ...b }))
    .toSorted((a, b) => a.net - b.net);
  const credit = balances
    .filter((b) => b.net > 0)
    .map((b) => ({ ...b }))
    .toSorted((a, b) => b.net - a.net);
  const transfers = [];
  let j = 0;
  for (const from of debt) {
    while (from.net < 0) {
      const to = credit[j],
        amount = Math.min(to.net, -from.net);
      transfers.push({ from: from.name, to: to.name, amount });
      to.net -= amount;
      from.net += amount;
      if (!to.net) j++;
    }
  }
  return { balances, transfers, total };
}
