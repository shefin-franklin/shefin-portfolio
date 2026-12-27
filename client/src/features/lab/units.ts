import { choice, results, tool, n } from './core.ts';
function convert(title: string, units: Record<string, number>) {
  const names = Object.keys(units);
  return tool(
    title + ' converter',
    'Convert ' + names.join(', ') + '.',
    [n('Quantity', 1), choice('From', names)],
    ([v, u]) =>
      results(Object.fromEntries(names.map((k) => [k, (Number(v) * units[u]) / units[k]])))
  );
}
export const units = {
  length: convert('Length', {
    metres: 1,
    centimetres: 0.01,
    millimetres: 0.001,
    kilometres: 1000,
    inches: 0.0254,
    feet: 0.3048,
    yards: 0.9144,
    miles: 1609.344
  }),
  mass: convert('Mass', {
    kilograms: 1,
    grams: 0.001,
    milligrams: 1e-6,
    tonnes: 1000,
    pounds: 0.45359237,
    ounces: 0.028349523125
  }),
  area: convert('Area', {
    'm²': 1,
    'ft²': 0.09290304,
    acres: 4046.8564224,
    cents: 40.468564224,
    hectares: 10000,
    'km²': 1e6
  }),
  volume: convert('Volume', {
    litres: 1,
    millilitres: 0.001,
    'm³': 1000,
    'US gallons': 3.785411784,
    'US cups': 0.2365882365,
    'Imperial gallons': 4.54609
  }),
  speed: convert('Speed', { 'km/h': 1, 'm/s': 3.6, mph: 1.609344, knots: 1.852 }),
  storage: convert('Digital storage', {
    bytes: 1,
    bits: 0.125,
    KB: 1000,
    KiB: 1024,
    MB: 1e6,
    MiB: 2 ** 20,
    GB: 1e9,
    GiB: 2 ** 30,
    TB: 1e12,
    TiB: 2 ** 40
  }),
  pressure: convert('Pressure', {
    Pa: 1,
    kPa: 1000,
    bar: 100000,
    atm: 101325,
    psi: 6894.757293,
    torr: 101325 / 760
  }),
  energy: convert('Energy', { joules: 1, kJ: 1000, kWh: 3600000, kcal: 4184, Wh: 3600 }),
  power: convert('Power', { watts: 1, kW: 1000, MW: 1e6, 'mechanical hp': 745.69987158 }),
  'angle-units': convert('Angle', {
    degrees: 1,
    radians: 180 / Math.PI,
    turns: 360,
    gradians: 0.9
  }),
  frequency: convert('Frequency', { Hz: 1, kHz: 1e3, MHz: 1e6, GHz: 1e9, rpm: 1 / 60 }),
  force: convert('Force', { newtons: 1, kN: 1000, kgf: 9.80665, lbf: 4.448221615, dyne: 0.00001 }),
  temperature: tool(
    'Temperature converter',
    'Convert Celsius, Fahrenheit and Kelvin above absolute zero.',
    [n('Temperature', 25, -459.67), choice('From', ['Celsius', 'Fahrenheit', 'Kelvin'])],
    ([v, u]) => {
      const x = Number(v),
        c = u === 'Celsius' ? x : u === 'Fahrenheit' ? ((x - 32) * 5) / 9 : x - 273.15;
      if (c < -273.150000001) throw Error('Temperature is below absolute zero.');
      return results({ Celsius: c, Fahrenheit: (c * 9) / 5 + 32, Kelvin: Math.max(0, c + 273.15) });
    }
  )
};
