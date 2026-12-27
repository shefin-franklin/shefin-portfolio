# Tool collection plan

Build eight projects with 13 independently usable tools in each. Keep the 18 existing editors, their URLs and saved pins. Only count tools with a distinct task, working input, calculated result and direct route.

| Project | Audience | Outcome |
| --- | --- | --- |
| Money | Students and households | Compare costs, debt and savings |
| Math | Students | Solve arithmetic, algebra and statistics problems |
| Geometry | Makers and learners | Calculate dimensions, areas and volumes |
| Units | Engineers and travellers | Convert a quantity across compatible units |
| Writing | Editors | Inspect, clean and restructure drafts |
| Developer | Programmers | Convert and inspect structured text |
| Time | Planners | Compare dates, deadlines and time budgets |
| Engineering | Technical students | Estimate electrical, mechanical and data quantities |

## Delivery sequence

1. Use one typed definition per tool. Provide example inputs, units, bounds and a local calculation. Do not send entered values to a server.
2. Provide searchable categories, direct links, pins, related tools and local copy and download. Keep inputs out of URLs. Make each collection reachable from an editable project entry.
3. Check each example and input validation, exercise representative edge cases, run the production build and verify all routes in a browser. Verify existing project edits and deletions survive startup.
4. For future additions, add a distinct calculation, document assumptions, test known answers and verify mobile keyboard access before publishing. Keep estimates separate from professional advice.

## Rollout and maintenance

The catalogue grows from 18 to 122 tools. Eight editable projects bring the default portfolio to 24 entries. Deploy both web and API builds. At startup the API adds missing entries in one revision, matching existing slugs or demo URLs, including drafts. Pending project reviews, the 100-project limit, document size limits or a concurrent update can defer this step until a later restart. After migration, deleting an entry keeps it deleted.

Run `npm run check` with the local test database available. Check each link below after deployment. Confirm that the category shows 13 results, the example returns a value, edits clear stale results and text exports match the result. The calculator tests cover representative reference values and errors. They do not establish numerical accuracy for every input.

## Project and tool index

### [Personal finance calculators](https://www.shefin.dev/projects/money-lab)

[Open the Money collection](https://www.shefin.dev/tools?group=Money) · [Source](https://github.com/shefin-franklin/shefin-portfolio/blob/main/client/src/features/lab/money.ts)

- [Loan payment](https://www.shefin.dev/tools/loan-payment) — Estimate fixed monthly instalments and total interest without fees.
- [Simple interest](https://www.shefin.dev/tools/simple-interest) — Calculate flat interest on the original balance.
- [Compound growth](https://www.shefin.dev/tools/compound-growth) — Forecast a deposit with periodic compounding.
- [Monthly investment](https://www.shefin.dev/tools/monthly-investment) — Estimate future value of end-of-month contributions at a constant nominal rate.
- [Savings target](https://www.shefin.dev/tools/savings-target) — Find the monthly deposit required without interest.
- [Inflation calculator](https://www.shefin.dev/tools/inflation-cost) — Estimate future prices and the purchasing power of cash.
- [Stacked discounts](https://www.shefin.dev/tools/sale-discount) — Apply two successive discounts and see the effective saving.
- [Inclusive tax breakdown](https://www.shefin.dev/tools/tax-breakdown) — Recover the pre-tax price from a tax-inclusive total.
- [Profit margin](https://www.shefin.dev/tools/profit-margin) — Compare gross margin with markup on cost.
- [Break-even volume](https://www.shefin.dev/tools/break-even) — Estimate units needed to cover fixed costs.
- [Freelance hourly rate](https://www.shefin.dev/tools/hourly-rate) — Set a rate from income, overhead and billable hours before tax.
- [Trip fuel budget](https://www.shefin.dev/tools/fuel-budget) — Estimate litres, fuel price and tolls for a road trip.
- [Pack price comparison](https://www.shefin.dev/tools/unit-price) — Compare differently sized packs using the same quantity unit.

### [Algebra and statistics lab](https://www.shefin.dev/projects/math-lab)

[Open the Math collection](https://www.shefin.dev/tools?group=Math) · [Source](https://github.com/shefin-franklin/shefin-portfolio/blob/main/client/src/features/lab/math.ts)

- [Percentage change](https://www.shefin.dev/tools/percent-change) — Measure relative change from a positive starting value.
- [Simplify a ratio](https://www.shefin.dev/tools/ratio-reducer) — Reduce two whole quantities to their smallest ratio.
- [GCD and LCM](https://www.shefin.dev/tools/common-multiples) — Find the greatest common divisor and least common multiple.
- [Quadratic roots](https://www.shefin.dev/tools/quadratic-roots) — Solve ax² + bx + c = 0, including complex roots.
- [Line through points](https://www.shefin.dev/tools/line-equation) — Find slope and intercept or identify a vertical line.
- [Descriptive statistics](https://www.shefin.dev/tools/number-summary) — Compute mean, median, range and population standard deviation.
- [Weighted average](https://www.shefin.dev/tools/weighted-average) — Combine scores with nonnegative weights.
- [Arithmetic series](https://www.shefin.dev/tools/arithmetic-series) — Find the nth term and sum for a constant step.
- [Geometric series](https://www.shefin.dev/tools/geometric-series) — Find the nth term and sum for a constant multiplier.
- [Combinations and permutations](https://www.shefin.dev/tools/combinations) — Count selections with and without order, without replacement.
- [Logarithm](https://www.shefin.dev/tools/logarithm) — Compute a logarithm in a chosen base.
- [Standard score](https://www.shefin.dev/tools/z-score) — Measure deviations from the population mean.
- [2 × 2 matrix inverse](https://www.shefin.dev/tools/matrix-inverse) — Find determinant and inverse for a matrix entered row by row.

### [Geometry workbench](https://www.shefin.dev/projects/geometry-lab)

[Open the Geometry collection](https://www.shefin.dev/tools?group=Geometry) · [Source](https://github.com/shefin-franklin/shefin-portfolio/blob/main/client/src/features/lab/geometry.ts)

- [Circle](https://www.shefin.dev/tools/circle) — Calculate diameter, circumference and area from radius.
- [Rectangle](https://www.shefin.dev/tools/rectangle) — Calculate floor area, border length and diagonal.
- [Triangle from sides](https://www.shefin.dev/tools/triangle) — Use Heron’s formula for area and inradius.
- [Right triangle](https://www.shefin.dev/tools/right-triangle) — Find the hypotenuse and acute angles from the two legs.
- [Trapezoid](https://www.shefin.dev/tools/trapezoid) — Find area and midline between parallel bases.
- [Circular sector](https://www.shefin.dev/tools/sector) — Calculate arc, chord and sector area.
- [Regular polygon](https://www.shefin.dev/tools/polygon) — Find area, perimeter and interior angle from equal sides.
- [Sphere](https://www.shefin.dev/tools/sphere) — Calculate volume and surface area of a ball.
- [Cylinder](https://www.shefin.dev/tools/cylinder) — Measure capacity and total area including both ends.
- [Right circular cone](https://www.shefin.dev/tools/cone) — Calculate slant height, volume and total surface area.
- [Rectangular prism](https://www.shefin.dev/tools/cuboid) — Measure box volume, surface area and space diagonal.
- [Coordinate distance](https://www.shefin.dev/tools/point-distance) — Find straight-line distance and midpoint in two dimensions.
- [Ring area](https://www.shefin.dev/tools/annulus) — Calculate material area and ring thickness.

### [Measurement converter suite](https://www.shefin.dev/projects/units-lab)

[Open the Units collection](https://www.shefin.dev/tools?group=Units) · [Source](https://github.com/shefin-franklin/shefin-portfolio/blob/main/client/src/features/lab/units.ts)

- [Length converter](https://www.shefin.dev/tools/length) — Convert metres, centimetres, millimetres, kilometres, inches, feet, yards, miles.
- [Mass converter](https://www.shefin.dev/tools/mass) — Convert kilograms, grams, milligrams, tonnes, pounds, ounces.
- [Area converter](https://www.shefin.dev/tools/area) — Convert m², ft², acres, cents, hectares, km².
- [Volume converter](https://www.shefin.dev/tools/volume) — Convert litres, millilitres, m³, US gallons, US cups, Imperial gallons.
- [Speed converter](https://www.shefin.dev/tools/speed) — Convert km/h, m/s, mph, knots.
- [Digital storage converter](https://www.shefin.dev/tools/storage) — Convert bytes, bits, KB, KiB, MB, MiB, GB, GiB, TB, TiB.
- [Pressure converter](https://www.shefin.dev/tools/pressure) — Convert Pa, kPa, bar, atm, psi, torr.
- [Energy converter](https://www.shefin.dev/tools/energy) — Convert joules, kJ, kWh, kcal, Wh.
- [Power converter](https://www.shefin.dev/tools/power) — Convert watts, kW, MW, mechanical hp.
- [Angle converter](https://www.shefin.dev/tools/angle-units) — Convert degrees, radians, turns, gradians.
- [Frequency converter](https://www.shefin.dev/tools/frequency) — Convert Hz, kHz, MHz, GHz, rpm.
- [Force converter](https://www.shefin.dev/tools/force) — Convert newtons, kN, kgf, lbf, dyne.
- [Temperature converter](https://www.shefin.dev/tools/temperature) — Convert Celsius, Fahrenheit and Kelvin above absolute zero.

### [Writing and editing toolkit](https://www.shefin.dev/projects/writing-lab)

[Open the Writing collection](https://www.shefin.dev/tools?group=Writing) · [Source](https://github.com/shefin-franklin/shefin-portfolio/blob/main/client/src/features/lab/writing.ts)

- [Word counter](https://www.shefin.dev/tools/word-count) — Count words, Unicode code points, lines and paragraphs.
- [Reading time](https://www.shefin.dev/tools/reading-time) — Estimate silent reading and speech duration.
- [Keyword frequency](https://www.shefin.dev/tools/word-frequency) — Rank the 50 most frequent words ignoring case.
- [Case converter](https://www.shefin.dev/tools/case-switch) — Switch between upper, lower and capitalized words.
- [URL slug maker](https://www.shefin.dev/tools/slug-maker) — Turn a title into a lowercase, hyphenated Unicode slug.
- [Natural line sort](https://www.shefin.dev/tools/line-sort) — Sort lines alphabetically with natural number ordering.
- [Remove duplicate lines](https://www.shefin.dev/tools/unique-lines) — Keep the first occurrence of each exact line.
- [Line numbering](https://www.shefin.dev/tools/number-lines) — Create a numbered list with a custom starting index.
- [Whitespace cleaner](https://www.shefin.dev/tools/clean-spacing) — Trim lines, collapse spaces and remove repeated blank lines.
- [Literal find and replace](https://www.shefin.dev/tools/find-replace) — Replace matching text without regular expressions.
- [Name initials](https://www.shefin.dev/tools/initials) — Extract capitalized initials from one name per line.
- [Email list extractor](https://www.shefin.dev/tools/extract-emails) — Find unique email-like addresses in notes for review.
- [Grapheme reversal](https://www.shefin.dev/tools/text-reverse) — Reverse text while keeping emoji and combining marks together.

### [Developer format workbench](https://www.shefin.dev/projects/developer-lab)

[Open the Developer collection](https://www.shefin.dev/tools?group=Developer) · [Source](https://github.com/shefin-franklin/shefin-portfolio/blob/main/client/src/features/lab/developer.ts)

- [JSON formatter](https://www.shefin.dev/tools/json-format) — Format or compact JSON using JavaScript number precision.
- [JSON pointer lookup](https://www.shefin.dev/tools/json-path) — Read a nested field with an RFC 6901 pointer.
- [URL inspector](https://www.shefin.dev/tools/url-inspector) — Separate a web address into components without visiting it.
- [Query string to JSON](https://www.shefin.dev/tools/query-json) — Group repeated URL parameters into arrays.
- [URL component codec](https://www.shefin.dev/tools/url-codec) — Encode or decode one percent-escaped URL component.
- [Base64 text codec](https://www.shefin.dev/tools/base64-text) — Convert UTF-8 text to or from standard Base64.
- [HTML entity escaper](https://www.shefin.dev/tools/html-escape) — Escape markup characters for an HTML text snippet.
- [Unicode inspector](https://www.shefin.dev/tools/unicode-points) — List characters and their hexadecimal code points.
- [UTF-8 size](https://www.shefin.dev/tools/byte-count) — Compare bytes with UTF-16 code units and Unicode character count.
- [Integer base converter](https://www.shefin.dev/tools/number-base) — Convert unsigned binary, octal, decimal and hexadecimal integers.
- [Hex to RGB](https://www.shefin.dev/tools/hex-color) — Generate RGB values and normalized channels from a six-digit color.
- [CSS font size converter](https://www.shefin.dev/tools/css-units) — Convert pixels to rem and percentage against a root font size.
- [Identifier converter](https://www.shefin.dev/tools/identifier-style) — Generate camelCase, PascalCase, snake_case and kebab-case names.

### [Calendar and time planner](https://www.shefin.dev/projects/time-lab)

[Open the Time collection](https://www.shefin.dev/tools?group=Time) · [Source](https://github.com/shefin-franklin/shefin-portfolio/blob/main/client/src/features/lab/time.ts)

- [Date difference](https://www.shefin.dev/tools/date-distance) — Find elapsed calendar days and whole weeks.
- [Date offset](https://www.shefin.dev/tools/date-shift) — Move a calendar date forward or backward by whole days.
- [Weekday count](https://www.shefin.dev/tools/workdays) — Count Monday to Friday inclusive of both dates, ignoring holidays.
- [Year progress](https://www.shefin.dev/tools/year-progress) — Calculate day number and days remaining, including leap years.
- [Weekday finder](https://www.shefin.dev/tools/calendar-day) — Find the day of the week for a historical or future date.
- [Unix timestamp reader](https://www.shefin.dev/tools/unix-time) — Convert epoch seconds to UTC and local time.
- [Shift duration](https://www.shefin.dev/tools/shift-hours) — Subtract breaks from a shift shorter than 24 hours, including overnight shifts.
- [UTC offset converter](https://www.shefin.dev/tools/clock-zone) — Compare two fixed offsets without daylight saving adjustments.
- [Study block planner](https://www.shefin.dev/tools/study-blocks) — Fit complete focus sessions with breaks between them.
- [Reading schedule](https://www.shefin.dev/tools/reading-plan) — Set a daily page target to finish a book.
- [Playback speed](https://www.shefin.dev/tools/playback) — Estimate viewing time for a lecture or podcast.
- [Meeting cost](https://www.shefin.dev/tools/meeting-cost) — Estimate team time and cost at a blended hourly rate.
- [Running pace](https://www.shefin.dev/tools/running-pace) — Calculate speed and average minutes per kilometre.

### [Engineering calculators](https://www.shefin.dev/projects/engineering-lab)

[Open the Engineering collection](https://www.shefin.dev/tools?group=Engineering) · [Source](https://github.com/shefin-franklin/shefin-portfolio/blob/main/client/src/features/lab/engineering.ts)

- [Ohm’s law](https://www.shefin.dev/tools/ohms-law) — Estimate DC current and power from voltage and resistance.
- [Resistor network](https://www.shefin.dev/tools/resistor-pair) — Combine two resistors in series or parallel.
- [Voltage divider](https://www.shefin.dev/tools/voltage-divider) — Estimate unloaded output across the lower resistor.
- [RC filter](https://www.shefin.dev/tools/rc-filter) — Find the time constant and cutoff of a first-order RC filter.
- [Battery runtime](https://www.shefin.dev/tools/battery-runtime) — Estimate steady load duration at the rated battery voltage.
- [Appliance running cost](https://www.shefin.dev/tools/electricity-cost) — Estimate electricity consumption at a flat tariff.
- [Download time](https://www.shefin.dev/tools/transfer-time) — Estimate time from decimal GB, Mbps and usable bandwidth.
- [Screen density](https://www.shefin.dev/tools/pixel-density) — Calculate pixels per inch and pixel pitch.
- [Aspect ratio fit](https://www.shefin.dev/tools/aspect-fit) — Fit a source image into a target box without cropping.
- [Kinetic energy](https://www.shefin.dev/tools/kinetic-energy) — Estimate translational energy and momentum at everyday speeds.
- [Gravity and height](https://www.shefin.dev/tools/potential-energy) — Estimate gravitational potential energy near Earth’s surface.
- [Motion duration](https://www.shefin.dev/tools/travel-time) — Calculate elapsed travel time at constant speed.
- [Wavelength](https://www.shefin.dev/tools/wave-length) — Find wavelength and period from frequency and wave speed.

## Verification at introduction

- The repository check passed with 195 web tests and 98 API tests, including draft preservation and deletion after migration.
- Local production Chromium checks ran all 104 examples at a 360-pixel viewport and compared the displayed output with the registry. Each collection showed 13 tools.
- Browser checks covered the eight project links, sitemap inclusion, search, pin persistence and removal, and copy, TXT download, clear and reset on the loan calculator.
