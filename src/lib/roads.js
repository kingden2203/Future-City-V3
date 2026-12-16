import layout from '../data/layout.json'

export const LAYOUT = layout
export const ROADS = layout.roads                              // Blender coords: axis 'x' => E-W road at y=pos; 'y' => N-S road at x=pos
export const NS_X = ROADS.filter((r) => r.axis === 'y').map((r) => ({ pos: r.pos, w: r.width }))     // three.js x of N-S roads
export const EW_Z = ROADS.filter((r) => r.axis === 'x').map((r) => ({ pos: -r.pos, w: r.width }))    // three.js z of E-W roads
export const HWY = { z: -100, x0: -920, x1: 920, y: 11.35, deck: 27.8 }                               // elevated highway (three coords)

export function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

/** Traffic lanes (right-hand traffic). three.js: heading +x => right is +z ; heading +z => right is -x. */
export function buildLanes() {
  const lanes = []
  for (const r of ROADS) {
    const avenue = r.kind === 'avenue'
    const offs = avenue ? [1.85, 5.55] : [3.5]
    for (const dir of [1, -1]) {
      for (const off of offs) {
        if (r.axis === 'x') {
          const zc = -r.pos
          const lane = { axis: 'x', fixed: zc + dir * off, a: r.lo, b: r.hi, dir, y: 0.32, vmax: avenue ? 14 : 11, avenue, hwy: false, cross: [] }
          for (const n of NS_X) {
            const stop = n.pos - dir * (n.w / 2 + 6)
            const u = dir > 0 ? stop - lane.a : lane.b - stop
            lane.cross.push({ u })
          }
          lanes.push(lane)
        } else {
          const lane = { axis: 'z', fixed: r.pos - dir * off, a: -r.hi, b: -r.lo, dir, y: 0.32, vmax: avenue ? 14 : 11, avenue, hwy: false, cross: [] }
          for (const n of EW_Z) {
            const stop = n.pos - dir * (n.w / 2 + 6)
            const u = dir > 0 ? stop - lane.a : lane.b - stop
            lane.cross.push({ u })
          }
          lanes.push(lane)
        }
      }
    }
  }
  // elevated expressway: 3 lanes per direction, never stops
  for (const dir of [1, -1]) for (const off of [2.85, 6.35, 9.85]) {
    lanes.push({ axis: 'x', fixed: HWY.z + dir * off, a: HWY.x0, b: HWY.x1, dir, y: HWY.y, vmax: off > 8 ? 24 : off > 5 ? 28 : 31, avenue: false, hwy: true, cross: [] })
  }
  lanes.forEach((l) => { l.cross.sort((p, q) => p.u - q.u); l.L = l.b - l.a; l.veh = [] })
  return lanes
}

export const lanePos = (lane, u, out) => {
  const along = lane.dir > 0 ? lane.a + u : lane.b - u
  if (lane.axis === 'x') out.set(along, lane.y, lane.fixed); else out.set(lane.fixed, lane.y, along)
  return out
}
export const laneRotY = (lane) => (lane.axis === 'x' ? (lane.dir > 0 ? 0 : Math.PI) : (lane.dir > 0 ? -Math.PI / 2 : Math.PI / 2))

// signal cycle: EW green 14 s, all-red 3 s, NS green 14 s, all-red 3 s
export const CYCLE = 34
export const signal = (t) => {
  const p = ((t % CYCLE) + CYCLE) % CYCLE
  return { ew: p < 14, ns: p >= 17 && p < 31, ewAmber: p >= 12 && p < 14, nsAmber: p >= 29 && p < 31 }
}
