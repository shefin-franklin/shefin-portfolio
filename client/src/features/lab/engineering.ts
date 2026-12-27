import { calc, n, pos, count, check } from './core.ts';
const voltage = pos('Voltage (V)', 12),
  current = pos('Current (A)', 2),
  resistance = pos('Resistance (Ω)', 1000),
  power = pos('Power (W)', 60),
  mass = pos('Mass (kg)', 10),
  distance = pos('Distance (m)', 100),
  speed = pos('Speed (m/s)', 5);
export const engineering = {
  'ohms-law': calc(
    'Ohm’s law',
    'Estimate DC current and power from voltage and resistance.',
    [voltage, resistance],
    (v, r) => ({ 'Current (A)': v / r, 'Power (W)': (v * v) / r })
  ),
  'resistor-pair': calc(
    'Resistor network',
    'Combine two resistors in series or parallel.',
    [resistance, pos('Second resistance (Ω)', 2200)],
    (a, b) => ({ 'Series (Ω)': a + b, 'Parallel (Ω)': (a * b) / (a + b) })
  ),
  'voltage-divider': calc(
    'Voltage divider',
    'Estimate unloaded output across the lower resistor.',
    [voltage, pos('Upper resistance (Ω)', 2000), pos('Lower resistance (Ω)', 1000)],
    (v, a, b) => ({ 'Output (V)': (v * b) / (a + b), 'Current (mA)': (1000 * v) / (a + b) })
  ),
  'rc-filter': calc(
    'RC filter',
    'Find the time constant and cutoff of a first-order RC filter.',
    [resistance, pos('Capacitance (µF)', 10)],
    (r, c) => ({ 'Time constant (ms)': (r * c) / 1000, 'Cutoff (Hz)': 1e6 / (2 * Math.PI * r * c) })
  ),
  'battery-runtime': calc(
    'Battery runtime',
    'Estimate steady load duration at the rated battery voltage.',
    [pos('Capacity (mAh)', 5000), current, n('Usable charge (%)', 85, 1, 100)],
    (c, i, f) => ({ 'Runtime (hours)': (c * f) / 100000 / i })
  ),
  'electricity-cost': calc(
    'Appliance running cost',
    'Estimate electricity consumption at a flat tariff.',
    [power, n('Hours per day', 6, 0, 24), count('Days', 30), n('Cost per kWh', 7)],
    (p, h, d, r) => ({ 'Energy (kWh)': (p * h * d) / 1000, Cost: (p * h * d * r) / 1000 })
  ),
  'transfer-time': calc(
    'Download time',
    'Estimate time from decimal GB, Mbps and usable bandwidth.',
    [pos('File size (GB)', 2), pos('Connection (Mbps)', 50), n('Efficiency (%)', 90, 1, 100)],
    (f, b, e) => {
      const s = (f * 800000) / b / e;
      return { Seconds: s, Minutes: s / 60 };
    }
  ),
  'pixel-density': calc(
    'Screen density',
    'Calculate pixels per inch and pixel pitch.',
    [count('Width (px)', 1920), count('Height (px)', 1080), pos('Diagonal (inches)', 24)],
    (w, h, d) => ({ PPI: Math.hypot(w, h) / d, 'Pitch (mm)': (25.4 * d) / Math.hypot(w, h) })
  ),
  'aspect-fit': calc(
    'Aspect ratio fit',
    'Fit a source image into a target box without cropping.',
    [
      count('Source width', 1920),
      count('Source height', 1080),
      count('Box width', 800),
      count('Box height', 600)
    ],
    (w, h, x, y) => {
      const k = Math.min(x / w, y / h);
      check(Math.min(w, h) * k >= 0.5, 'Box is too small.');
      return {
        'Width (px)': Math.round(w * k),
        'Height (px)': Math.round(h * k),
        'Scale (%)': 100 * k
      };
    }
  ),
  'kinetic-energy': calc(
    'Kinetic energy',
    'Estimate translational energy and momentum at everyday speeds.',
    [mass, speed],
    (m, v) => ({ 'Energy (J)': (m * v * v) / 2, 'Momentum (kg·m/s)': m * v })
  ),
  'potential-energy': calc(
    'Gravity and height',
    'Estimate gravitational potential energy near Earth’s surface.',
    [mass, pos('Height (m)', 15)],
    (m, h) => ({ 'Weight (N)': 9.80665 * m, 'Energy (J)': 9.80665 * m * h })
  ),
  'travel-time': calc(
    'Motion duration',
    'Calculate elapsed travel time at constant speed.',
    [distance, speed],
    (d, v) => ({ Seconds: d / v, Minutes: d / v / 60 })
  ),
  'wave-length': calc(
    'Wavelength',
    'Find wavelength and period from frequency and wave speed.',
    [pos('Frequency (Hz)', 440), pos('Wave speed (m/s)', 343)],
    (f, v) => ({ 'Wavelength (m)': v / f, 'Period (s)': 1 / f })
  )
};
