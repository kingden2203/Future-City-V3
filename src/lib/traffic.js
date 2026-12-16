import { buildLanes, mulberry32, signal } from './roads'

const TYPES = {
  car:   { len: 4.4, w: 1.8, h: 1.4 },
  bus:   { len: 11.5, w: 2.5, h: 3.1 },
  truck: { len: 7.6, w: 2.4, h: 2.7 },
}
const PALETTE = ['#d8dde6', '#9aa4b2', '#1c2430', '#c9ced6', '#2a5db0', '#b53a3a', '#e8e8e8', '#3b4a5c', '#6a8fb8']

export function createSim(spacing = 55) {
  const lanes = buildLanes()
  const rnd = mulberry32(11)
  const vehicles = []
  lanes.forEach((l) => {
    const n = Math.max(1, Math.floor(l.L / spacing))
    for (let i = 0; i < n; i++) {
      const r = rnd()
      let type = 'car'
      if (l.hwy) type = r < 0.78 ? 'car' : r < 0.9 ? 'truck' : 'bus'
      else if (l.avenue && r < 0.08) type = 'bus'
      else if (r < 0.12) type = 'truck'
      const ems = type === 'car' && rnd() < 0.015
      const v = {
        lane: l, u: (i + rnd() * 0.4) * (l.L / n), type, len: TYPES[type].len, ...TYPES[type],
        vmax: l.vmax * (0.88 + 0.22 * rnd()), v: 0, ems,
        color: ems ? '#ffffff' : type === 'bus' ? '#2fa8c9' : type === 'truck' ? '#c8c2b4' : PALETTE[Math.floor(rnd() * PALETTE.length)],
      }
      v.v = v.vmax * 0.6
      l.veh.push(v); vehicles.push(v)
    }
    l.veh.sort((p, q) => p.u - q.u)
  })
  return { lanes, vehicles, count: { car: 0, bus: 0, truck: 0 } }
}

const B = 4.5, MIN_GAP = 2.6
/** Car-following (safe-speed) + signal stop lines. Lanes are circular; vehicles wrap around. */
export function stepSim(sim, dt, clock) {
  const sg = signal(clock)
  for (const lane of sim.lanes) {
    const arr = lane.veh, n = arr.length
    const green = lane.hwy || (lane.axis === 'x' ? sg.ew : sg.ns)
    for (let i = 0; i < n; i++) {
      const v = arr[i]
      let vt = v.vmax
      if (n > 1) {
        const lead = arr[(i + 1) % n]
        const gap = (i === n - 1 ? lead.u + lane.L : lead.u) - lead.len / 2 - (v.u + v.len / 2)
        vt = Math.min(vt, Math.sqrt(2 * B * Math.max(gap - MIN_GAP, 0)))
      }
      if (!green && lane.cross.length) {
        for (const c of lane.cross) {
          const d = c.u - (v.u + v.len / 2)
          if (d < -1) continue
          if (d < 90) vt = Math.min(vt, Math.sqrt(2 * B * Math.max(d - 1.2, 0)))
          break
        }
      }
      const dv = vt - v.v
      v.v = Math.max(0, v.v + Math.max(-B * 1.6 * dt, Math.min(2.4 * dt, dv)))
    }
    for (let i = 0; i < n; i++) arr[i].u += arr[i].v * dt
    while (n && arr[n - 1].u >= lane.L) { const x = arr.pop(); x.u -= lane.L; arr.unshift(x) }
  }
  return sg
}

export function trafficMetrics(sim) {
  let sum = 0, slow = 0, n = 0
  for (const v of sim.vehicles) { sum += v.v; n++; if (v.v < 0.3 * v.vmax) slow++ }
  return { vehicles: n, avgSpeed: n ? Math.round((sum / n) * 3.6) : 0, congestion: n ? Math.round((slow / n) * 100) : 0 }
}
