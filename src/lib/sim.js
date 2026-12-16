// Deterministic simulated metrics. NOTHING here is real data; the UI labels it "SIMULATED".
export const hash = (str) => {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) }
  return ((h >>> 0) % 100000) / 100000
}
const bell = (t, c, w) => Math.exp(-Math.pow((t - c) / w, 2))
export const occupancyCurve = (kind, t) => {
  if (kind === 'office') return 0.06 + 0.9 * (bell(t, 10.5, 2.6) + bell(t, 15.5, 2.8)) * 0.62
  if (kind === 'resid') return 0.35 + 0.6 * (bell(t, 21, 4) + bell(t, 4, 3.5) * 0.7)
  return 0.05 + 0.92 * bell(t, 16.5, 4.4)
}
export const sunFactor = (t) => Math.max(0, Math.sin(((t - 6) / 12) * Math.PI))

export function buildingStats(id, cat, t, ctl = {}) {
  const r = hash(id)
  const occ = Math.min(0.99, occupancyCurve(cat.kind, t) * (0.85 + 0.3 * r))
  let kw = cat.kw * (0.45 + 0.55 * occ) * (0.92 + 0.16 * r)
  if (ctl.eco) kw *= 0.88
  if (ctl.lights === false) kw *= 0.93
  const solarKw = (ctl.solar === false ? 0 : cat.solar) * sunFactor(t) * (0.9 + 0.1 * r)
  return {
    occupancyPct: Math.round(occ * 100), people: Math.round(occ * cat.cap),
    energyKw: Math.round(kw), solarKw: Math.round(solarKw),
    floors: Math.round(cat.h / 4),
    systems: [
      { k: 'Smart lighting', ok: ctl.lights !== false },
      { k: 'HVAC optimiser', ok: true, note: ctl.eco ? 'eco mode' : 'standard' },
      { k: 'Elevator AI dispatch', ok: r > 0.04 },
      { k: 'IoT sensors', ok: true, note: `${Math.round(120 + r * 900)} nodes` },
      { k: 'Fire & safety', ok: true },
    ],
  }
}

export const aqiAt = (x, z, t, isPark) => {
  const rush = 0.55 * (bell(t, 8.3, 1.6) + bell(t, 18, 1.8))
  const nearHwy = Math.exp(-Math.pow((z + 100) / 70, 2))      // elevated highway runs along z = -100
  const core = Math.exp(-(x * x + z * z) / (2 * 320 * 320))
  return Math.round(34 + 38 * rush + 26 * nearHwy + 22 * core - (isPark ? 14 : 0) + 6 * Math.sin(x * 0.01 + t * 0.2))
}
export const aqiColor = (v) => (v < 50 ? '#35e08a' : v < 80 ? '#e8e04a' : v < 110 ? '#ff9a3c' : '#ff4a4a')

export const INFRA_TYPES = [
  { k: 'streetlight', c: '#ffd27a', label: 'Smart streetlight' },
  { k: 'air', c: '#5ef2a0', label: 'Air-quality sensor' },
  { k: 'traffic', c: '#ff7b7b', label: 'Traffic sensor' },
  { k: 'waste', c: '#c58bff', label: 'Smart waste bin' },
  { k: 'water', c: '#5ab8ff', label: 'Water flow meter' },
  { k: 'power', c: '#ffe14a', label: 'Grid transformer' },
]
export function infraReading(node, t) {
  const r = hash('n' + node.idx)
  const night = sunFactor(t) < 0.05
  switch (node.k) {
    case 'streetlight': return [['Dimming', `${night ? 85 + Math.round(r * 15) : 0}%`], ['Lamp status', night ? 'ON (adaptive)' : 'OFF (daylight)'], ['Power', `${night ? (60 + r * 40).toFixed(0) : 0} W`]]
    case 'air': return [['PM2.5', `${(7 + r * 16 + 8 * bell(t, 8.5, 2)).toFixed(1)} µg/m³`], ['CO₂', `${Math.round(410 + r * 60)} ppm`], ['Temperature', `${(19 + 7 * sunFactor(t)).toFixed(1)} °C`]]
    case 'traffic': return [['Flow', `${Math.round(8 + r * 30 + 24 * (bell(t, 8.3, 1.6) + bell(t, 18, 1.8)))} veh/min`], ['Avg speed', `${Math.round(28 + r * 24)} km/h`], ['Signal', 'adaptive']]
    case 'waste': return [['Fill level', `${Math.round(((r * 70 + t * 3) % 100))}%`], ['Compactor', 'idle'], ['Next pickup', 'auto-scheduled']]
    case 'water': return [['Pressure', `${(3.2 + r * 0.8).toFixed(2)} bar`], ['Flow', `${Math.round(40 + r * 90)} L/min`], ['Leak check', 'no leak']]
    default: return [['Load', `${Math.round(35 + r * 40 + 14 * bell(t, 19, 3))}%`], ['Voltage', `${(228 + r * 4).toFixed(1)} V`], ['Temp', `${Math.round(38 + r * 14)} °C`]]
  }
}
