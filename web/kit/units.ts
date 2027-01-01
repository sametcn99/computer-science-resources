import { type Operation, requireInput as check } from './operation'
const scales: Record<string, Record<string, number>> = {
  voltage: { V: 1, nV: 1e-9, µV: 0.000001, mV: 0.001, kV: 1000, MV: 1000000 },
  current: { A: 1, nA: 1e-9, µA: 0.000001, mA: 0.001, kA: 1000, MA: 1000000 },
  resistance: { Ω: 1, nΩ: 1e-9, µΩ: 0.000001, mΩ: 0.001, kΩ: 1000, MΩ: 1000000 },
  capacitance: { µF: 0.000001, nF: 1e-9, pF: 1e-12, mF: 0.001, F: 1 },
  inductance: { mH: 0.001, H: 1, µH: 0.000001, nH: 1e-9, pH: 1e-12 },
  conductance: { S: 1, nS: 1e-9, µS: 0.000001, mS: 0.001, kS: 1000, MS: 1000000 },
  charge: { C: 1, mC: 0.001, µC: 0.000001, Ah: 3600, mAh: 3.6, kAh: 3600000 },
  magnetic: { T: 1, mT: 0.001, µT: 0.000001, nT: 1e-9, G: 0.0001, mG: 1e-7 },
  flux: { Wb: 1, mWb: 0.001, µWb: 0.000001, Mx: 1e-8, V·s: 1 },
  force: {
    N: 1,
    mN: 0.001,
    kN: 1000,
    dyn: 0.00001,
    kgf: 9.80665,
    lbf: 4.4482216152605,
    ozf: 0.2780138509537812
  },
  torque: {
    N·m: 1,
    N·cm: 0.01,
    N·mm: 0.001,
    kN·m: 1000,
    lbf·ft: 1.3558179483314003,
    lbf·in: 0.11298482902761668,
    kgf·m: 9.80665
  },
  acceleration: {
    'm/s²': 1,
    'ft/s²': 0.3048,
    'cm/s²': 0.01,
    'km/h/s': 0.2777777777777778,
    'g₀': 9.80665
  },
  density: { 'kg/m³': 1, 'g/L': 1, 'g/cm³': 1000, 'kg/L': 1000, 'lb/ft³': 16.018463373960138 },
  'volume-flow': {
    'L/min': 0.000016666666666666667,
    'm³/s': 1,
    'L/s': 0.001,
    'm³/h': 0.0002777777777777778,
    'US gal/min': 0.0000630901964,
    'ft³/min': 0.0004719474432000001
  },
  'mass-flow': {
    'kg/s': 1,
    'g/s': 0.001,
    'kg/h': 0.0002777777777777778,
    't/h': 0.2777777777777778,
    'lb/min': 0.007559872833333333
  },
  viscosity: { Pa·s: 1, mPa·s: 0.001, P: 0.1, cP: 0.001 },
  'kinematic-viscosity': { 'm²/s': 1, 'mm²/s': 0.000001, St: 0.0001, cSt: 0.000001 },
  illumination: { lx: 1, klx: 1000, ph: 10000, fc: 10.763910416709722 },
  typography: {
    px: 1,
    pt: 1.3333333333333333,
    pc: 16,
    in: 96,
    cm: 37.79527559055118,
    mm: 3.7795275590551185,
    Q: 0.9448818897637796
  },
  'pixel-density': { ppi: 1, 'px/cm': 2.54, 'px/mm': 25.4, 'px/m': 0.0254, 'dppx (CSS)': 96 },
  concentration: { ppm: 0.000001, ppb: 1e-9, ppt: 1e-12, '%': 0.01, '‰': 0.001, ratio: 1 },
  'angular-speed': {
    'rad/s': 1,
    'deg/s': 0.017453292519943295,
    'rev/s': 6.283185307179586,
    rpm: 0.10471975511965977,
    'rev/h': 0.0017453292519943296
  },
  'energy-density': {
    'J/m³': 1,
    'kJ/m³': 1000,
    'Wh/L': 3600000,
    'kWh/m³': 3600000,
    'MJ/L': 1000000000
  },
  'heat-capacity': { 'J/(kg·K)': 1, 'kJ/(kg·K)': 1000, 'J/(g·K)': 1000, 'cal/(g·K)': 4184 },
  'temperature-step': { 'Δ°C': 1, 'Δ°F': 0.5555555555555556, ΔK: 1, 'Δ°R': 0.5555555555555556 },
  momentum: { 'kg·m/s': 1, 'g·cm/s': 0.00001, N·s: 1, 'lb·ft/s': 0.13825495437600002 },
  'fuel-rate': {
    'L/100 km': 1,
    'L/km': 100,
    'US gal/100 mi': 2.352145833333333,
    'UK gal/100 mi': 2.824809363318222
  },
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
      return unit.padEnd(Math.max(10, unit.length + 2)) + Number(y.toPrecision(12))
    })
    .join('\n')
}
