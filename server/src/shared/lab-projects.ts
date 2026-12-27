import type { Entry } from './entries.ts';
function project(
  group: string,
  title: string,
  cover: Entry['cover'],
  summary: string,
  example: string,
  method: string,
  limit: string
): Entry {
  const name = group.toLowerCase();
  return {
    slug: name + '-lab',
    title,
    summary,
    cover,
    published: true,
    tags: group + ', TypeScript, React',
    url:
      'https://github.com/shefin-franklin/shefin-portfolio/blob/main/client/src/features/lab/' +
      name +
      '.ts',
    demo: 'https://www.shefin.dev/tools?group=' + group,
    content: [
      summary,
      '## Try it\n' + example,
      '## How it works\n' + method,
      limit,
      'The collection includes 13 browser tools. Run the examples, change the inputs and copy or download the results. Your inputs stay on your device.'
    ].join('\n\n')
  };
}
export const labProjects: Entry[] = [
  project(
    'Money',
    'Personal finance calculators',
    'tiles',
    'Explore borrowing costs, recurring deposits, shopping decisions and freelance rates.',
    'Compare the total interest on a 36-month loan with a 48-month loan at the same rate.',
    'The repayment calculator uses the monthly rate and a fixed instalment schedule. Zero-interest loans divide the principal evenly.',
    'Fees and variable rates can change real repayments. Use estimates for planning.'
  ),
  project(
    'Math',
    'Algebra and statistics lab',
    'code',
    'Solve equations, compare distributions and explore the difference between arrangements and selections.',
    'Choose three items from twelve. There are 220 combinations and 1,320 ordered selections.',
    'The selection counter uses integer arithmetic to keep large results exact. The statistics tool calculates population standard deviation.',
    'A singular matrix has no inverse. The matrix tool reports that condition explicitly.'
  ),
  project(
    'Geometry',
    'Geometry workbench',
    'orbit',
    'Calculate lengths, areas and volumes for drawings, models and material estimates.',
    'Enter three sides of length 3, 4 and 5 to find the area and perimeter of a triangle.',
    'The triangle tool checks the triangle inequality before applying Heron’s formula. Cylinder surface area includes both ends.',
    'Use the same length unit for every dimension. Allow separately for waste and tolerances.'
  ),
  project(
    'Units',
    'Measurement converter suite',
    'workspace',
    'Translate measurements across metric, imperial and digital conventions.',
    'Compare one US gallon with an imperial gallon, then compare a gigabyte with a gibibyte.',
    'Each quantity has a reference unit. Converting through that unit keeps the relationships consistent across output rows.',
    'Temperature uses scale offsets as well as multipliers and rejects readings below absolute zero.'
  ),
  project(
    'Writing',
    'Writing and editing toolkit',
    'palette',
    'Check a draft’s length, estimate speaking time and clean lists before publication.',
    'Paste a short speech and compare the time needed to read it silently with the time needed to deliver it.',
    'Word counts use Unicode letters and numbers. Line tools can preserve first occurrences, number entries or sort filenames naturally.',
    'Word boundaries vary by language. Check estimates for writing that uses few spaces.'
  ),
  project(
    'Developer',
    'Developer format workbench',
    'database',
    'Inspect JSON fields, parse web addresses and convert text between common representations.',
    'Look up /roles/0 in the example JSON, then inspect the query parameters of a URL.',
    'JSON pointers follow object keys and array indexes. Repeated query parameters become arrays so earlier values are preserved.',
    'JSON uses JavaScript number precision. Keep long identifiers in quotes.'
  ),
  project(
    'Time',
    'Calendar and time planner',
    'landscape',
    'Plan study blocks, estimate meeting costs and check dates across month and year boundaries.',
    'Check how many complete 25-minute focus sessions fit into three hours with five-minute breaks.',
    'The planner inserts a break between sessions. Calendar arithmetic uses UTC dates to avoid shifts caused by daylight saving.',
    'Weekday counts include both endpoints and do not account for local holidays.'
  ),
  project(
    'Engineering',
    'Engineering calculators',
    'network',
    'Estimate circuit behavior, energy use, image density and data transfer times.',
    'Compare the output of a resistor divider with different resistance values, keeping the input voltage fixed.',
    'The divider models an unloaded output. The appliance calculator combines power, operating time and a flat tariff.',
    'These are idealized estimates. Real components and networks introduce losses and tolerances.'
  )
];
