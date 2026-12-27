import { calc, n, pos, count, check } from './core.ts';
const rate = n('Annual rate (%)', 8, 0, 100),
  years = count('Years', 5, 100),
  principal = pos('Principal', 100000),
  price = pos('Price', 1200),
  percent = n('Percentage (%)', 15, 0, 100);
export const money = {
  'loan-payment': calc(
    'Loan payment',
    'Estimate fixed monthly instalments and total interest without fees.',
    [principal, rate, count('Months', 36, 1200)],
    (p, r, m) => {
      const i = r / 1200,
        pay = i ? (p * i) / -Math.expm1(-m * Math.log1p(i)) : p / m;
      return {
        'Monthly payment': pay,
        'Total interest': Math.max(0, pay * m - p),
        'Total paid': pay * m
      };
    }
  ),
  'simple-interest': calc(
    'Simple interest',
    'Calculate flat interest on the original balance.',
    [principal, rate, years],
    (p, r, y) => ({ Interest: (p * r * y) / 100, Maturity: p * (1 + (r * y) / 100) })
  ),
  'compound-growth': calc(
    'Compound growth',
    'Forecast a deposit with periodic compounding.',
    [principal, rate, years, count('Periods per year', 12, 365)],
    (p, r, y, k) => {
      const final = p * (1 + r / 100 / k) ** (k * y);
      return { Maturity: final, Interest: final - p };
    }
  ),
  'monthly-investment': calc(
    'Monthly investment',
    'Estimate future value of end-of-month contributions at a constant nominal rate.',
    [pos('Monthly deposit', 2000), rate, years],
    (p, r, y) => ({
      Contributions: p * y * 12,
      'Future value': r ? (p * Math.expm1(12 * y * Math.log1p(r / 1200))) / (r / 1200) : p * y * 12
    })
  ),
  'savings-target': calc(
    'Savings target',
    'Find the monthly deposit required without interest.',
    [pos('Goal', 50000), n('Already saved', 8000), count('Months left', 12)],
    (g, s, m) => ({ Remaining: Math.max(0, g - s), 'Per month': Math.max(0, g - s) / m })
  ),
  'inflation-cost': calc(
    'Inflation calculator',
    'Estimate future prices and the purchasing power of cash.',
    [price, rate, years],
    (p, r, y) => ({
      'Future price': p * (1 + r / 100) ** y,
      'Cash in today’s money': p / (1 + r / 100) ** y
    })
  ),
  'sale-discount': calc(
    'Stacked discounts',
    'Apply two successive discounts and see the effective saving.',
    [price, percent, n('Second discount (%)', 10, 0, 100)],
    (p, a, b) => {
      const f = (1 - a / 100) * (1 - b / 100);
      return { 'Final price': p * f, Saved: p * (1 - f), 'Effective discount (%)': 100 * (1 - f) };
    }
  ),
  'tax-breakdown': calc(
    'Inclusive tax breakdown',
    'Recover the pre-tax price from a tax-inclusive total.',
    [pos('Total including tax', 1180), n('Tax rate (%)', 18, 0, 100)],
    (p, r) => ({ 'Before tax': p / (1 + r / 100), Tax: (p * r) / (100 + r) })
  ),
  'profit-margin': calc(
    'Profit margin',
    'Compare gross margin with markup on cost.',
    [pos('Cost', 750), pos('Selling price', 1000)],
    (c, p) => ({
      Profit: p - c,
      'Margin (%)': (100 * (p - c)) / p,
      'Markup (%)': (100 * (p - c)) / c
    })
  ),
  'break-even': calc(
    'Break-even volume',
    'Estimate units needed to cover fixed costs.',
    [n('Fixed costs', 15000), price, n('Cost per unit', 800)],
    (f, p, c) => {
      check(p > c, 'Price must exceed unit cost.');
      const units = Math.ceil(f / (p - c));
      return { Units: units, Revenue: units * p };
    }
  ),
  'hourly-rate': calc(
    'Freelance hourly rate',
    'Set a rate from income, overhead and billable hours before tax.',
    [
      pos('Annual income goal', 600000),
      n('Yearly overhead', 80000),
      count('Working weeks', 46, 52),
      pos('Billable hours per week', 25)
    ],
    (a, o, w, h) => ({ 'Hourly rate': (a + o) / (w * h), 'Weekly revenue': (a + o) / w })
  ),
  'fuel-budget': calc(
    'Trip fuel budget',
    'Estimate litres, fuel price and tolls for a road trip.',
    [
      pos('Distance (km)', 420),
      pos('Efficiency (km/L)', 16),
      pos('Price per litre', 106),
      n('Tolls', 250)
    ],
    (d, e, p, t) => ({ Litres: d / e, 'Total cost': (d / e) * p + t, 'Cost per km': p / e + t / d })
  ),
  'unit-price': calc(
    'Pack price comparison',
    'Compare differently sized packs using the same quantity unit.',
    [pos('Price A', 90), pos('Quantity A', 500), pos('Price B', 150), pos('Quantity B', 900)],
    (a, b, c, d) => ({
      'A per unit': a / b,
      'B per unit': c / d,
      'Better value': a / b === c / d ? 'Equal' : a / b < c / d ? 'Pack A' : 'Pack B'
    })
  )
};
