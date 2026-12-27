import { calc, pos, signed, n, check } from './core.ts';
const r = pos('Radius', 5),
  h = pos('Height', 8),
  w = pos('Width', 4),
  l = pos('Length', 10),
  angle = n('Angle (degrees)', 60, 0, 360),
  p = Math.PI;
export const geometry = {
  circle: calc('Circle', 'Calculate diameter, circumference and area from radius.', [r], (a) => ({
    Diameter: 2 * a,
    Circumference: 2 * p * a,
    Area: p * a * a
  })),
  rectangle: calc(
    'Rectangle',
    'Calculate floor area, border length and diagonal.',
    [l, w],
    (a, b) => ({ Area: a * b, Perimeter: 2 * (a + b), Diagonal: Math.hypot(a, b) })
  ),
  triangle: calc(
    'Triangle from sides',
    'Use Heron’s formula for area and inradius.',
    [pos('Side A', 3), pos('Side B', 4), pos('Side C', 5)],
    (a, b, c) => {
      const s = (a + b + c) / 2;
      check(s > Math.max(a, b, c), 'Two sides must add up to more than the third.');
      const area = Math.sqrt(s * (s - a) * (s - b) * (s - c));
      return { Area: area, Perimeter: 2 * s, Inradius: area / s };
    }
  ),
  'right-triangle': calc(
    'Right triangle',
    'Find the hypotenuse and acute angles from the two legs.',
    [w, h],
    (a, b) => ({
      Hypotenuse: Math.hypot(a, b),
      'Angle A (°)': (Math.atan2(a, b) * 180) / p,
      'Angle B (°)': (Math.atan2(b, a) * 180) / p
    })
  ),
  trapezoid: calc(
    'Trapezoid',
    'Find area and midline between parallel bases.',
    [pos('Base A', 6), pos('Base B', 12), h],
    (a, b, c) => ({ Area: ((a + b) * c) / 2, Midline: (a + b) / 2 })
  ),
  sector: calc('Circular sector', 'Calculate arc, chord and sector area.', [r, angle], (a, b) => ({
    'Arc length': (2 * p * a * b) / 360,
    Chord: b === 360 ? 0 : 2 * a * Math.sin((p * b) / 360),
    Area: (p * a * a * b) / 360
  })),
  polygon: calc(
    'Regular polygon',
    'Find area, perimeter and interior angle from equal sides.',
    [n('Number of sides', 6, 3, 10000, true), l],
    (k, a) => ({
      Area: (k * a * a) / (4 * Math.tan(p / k)),
      Perimeter: k * a,
      'Interior angle (°)': 180 - 360 / k
    })
  ),
  sphere: calc('Sphere', 'Calculate volume and surface area of a ball.', [r], (a) => ({
    Volume: (4 * p * a ** 3) / 3,
    'Surface area': 4 * p * a * a
  })),
  cylinder: calc(
    'Cylinder',
    'Measure capacity and total area including both ends.',
    [r, h],
    (a, b) => ({ Volume: p * a * a * b, 'Surface area': 2 * p * a * (a + b) })
  ),
  cone: calc(
    'Right circular cone',
    'Calculate slant height, volume and total surface area.',
    [r, h],
    (a, b) => ({
      'Slant height': Math.hypot(a, b),
      Volume: (p * a * a * b) / 3,
      'Surface area': p * a * (a + Math.hypot(a, b))
    })
  ),
  cuboid: calc(
    'Rectangular prism',
    'Measure box volume, surface area and space diagonal.',
    [l, w, h],
    (a, b, c) => ({
      Volume: a * b * c,
      'Surface area': 2 * (a * b + b * c + a * c),
      Diagonal: Math.hypot(a, b, c)
    })
  ),
  'point-distance': calc(
    'Coordinate distance',
    'Find straight-line distance and midpoint in two dimensions.',
    [signed('x₁', 0), signed('y₁', 0), signed('x₂', 3), signed('y₂', 4)],
    (x, y, a, b) => ({
      Distance: Math.hypot(a - x, b - y),
      'Midpoint x': (x + a) / 2,
      'Midpoint y': (y + b) / 2
    })
  ),
  annulus: calc(
    'Ring area',
    'Calculate material area and ring thickness.',
    [pos('Outer radius', 10), pos('Inner radius', 7)],
    (a, b) => {
      check(a > b, 'Outer radius must be larger.');
      return { Thickness: a - b, Area: p * (a - b) * (a + b) };
    }
  )
};
