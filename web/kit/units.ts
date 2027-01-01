import { type Operation, requireInput as check } from './operation'
const scales: Record<string, Record<string, number>> = {
  bytes: {
    B: 1,
    bit: 0.125,
    kB: 1000,
    MB: 1000000,
    GB: 1000000000,
    TB: 1000000000000,
    PB: 1000000000000000,
    KiB: 1024,
    MiB: 1048576,
    GiB: 1073741824,
    TiB: 1099511627776,
    PiB: 1125899906842624
  },
  bandwidth: {
    Mbps: 1,
    kbps: 0.001,
    Gbps: 1000,
    bps: 0.000001,
    'MB/s': 8,
    'MiB/s': 8.388608,
    'GB/s': 8000
  },
  'time-units': {
    s: 1,
    ns: 1e-9,
    µs: 0.000001,
    ms: 0.001,
    min: 60,
    h: 3600,
    days: 86400,
    weeks: 604800
  },
  'frequency-hz': { Hz: 1, kHz: 1000, MHz: 1000000, GHz: 1000000000, rpm: 0.016666666666666666 },
  angle: { deg: 1, rad: 57.29577951308232, turn: 360, grad: 0.9 },
  length: {
    m: 1,
    mm: 0.001,
    cm: 0.01,
    km: 1000,
    in: 0.0254,
    ft: 0.3048,
    yd: 0.9144,
    mi: 1609.344,
    nmi: 1852
  },
  mass: { kg: 1, mg: 0.000001, g: 0.001, t: 1000, lb: 0.45359237, oz: 0.028349523125 },
  speed: { 'km/h': 1, 'm/s': 3.6, mph: 1.609344, knots: 1.852 },
  area: {
    'm²': 1,
    'cm²': 0.0001,
    'km²': 1000000,
    'ft²': 0.09290304,
    acre: 4046.8564224,
    ha: 10000
  },
  volume: { L: 1, mL: 0.001, 'm³': 1000, 'US gal': 3.785411784, 'US fl oz': 0.0295735295625 },
  pressure: { bar: 1, Pa: 0.00001, kPa: 0.01, MPa: 10, atm: 1.01325, psi: 0.06894757293168 },
  energy: { kWh: 3600000, Wh: 3600, J: 1, kJ: 1000, cal: 4.184, kcal: 4184 },
  power: { W: 1, mW: 0.001, kW: 1000, MW: 1000000, hp: 745.6998716 },
  temperature: { '°C': 1, '°F': 1, K: 1 }
}
export const run: Operation = ({ text, mode, id }) => {
  check(id && Object.hasOwn(scales, id) && Object.hasOwn(scales[id], mode), 'Select an input unit.')
  const x = Number(text)
  check(text.trim() && Number.isFinite(x), 'Enter a finite number.')
  const c = mode === '°F' ? (x - 32) / 1.8 : mode === 'K' ? x - 273.15 : x
  const temp: Record<string, number> = { '°C': c, '°F': c * 1.8 + 32, K: c + 273.15 }
  if (id === 'temperature') check(c >= -273.15, 'Temperature cannot be below absolute zero.')
  return Object.entries(scales[id])
    .map(([unit, n]) => {
      const y = id === 'temperature' ? temp[unit] : x * (scales[id][mode] / n)
      check(Number.isFinite(y), 'Use a smaller magnitude.')
      return unit.padEnd(10) + Number(y.toPrecision(12))
    })
    .join('\n')
}
