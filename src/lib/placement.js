import { EW_Z, LAYOUT, NS_X, ROADS, mulberry32 } from './roads'

/** Spots along both sidewalks of every road, skipping intersections. */
export function streetSpots({ spacing, edge, margin = 10, phaseB = 0 }) {
  const out = []
  for (const r of ROADS) {
    const hw = r.width / 2
    const a0 = r.axis === 'x' ? r.lo : -r.hi, a1 = r.axis === 'x' ? r.hi : -r.lo
    const perps = r.axis === 'x' ? NS_X : EW_Z
    for (const side of [-1, 1]) {
      for (let a = a0 + 28 + (side > 0 ? phaseB : 0); a < a1 - 28; a += spacing) {
        if (perps.some((p) => Math.abs(a - p.pos) < p.w / 2 + margin)) continue
        if (r.axis === 'x') out.push({ x: a, z: -r.pos + side * (hw + edge), side, axis: 'x' })
        else out.push({ x: r.pos + side * (hw + edge), z: a, side, axis: 'z' })
      }
    }
  }
  return out
}

/** Trees along streets + inside parks and the corners of the tower plaza block. */
export function treeSpots(density = 1) {
  const rnd = mulberry32(5)
  const out = []
  streetSpots({ spacing: 22, edge: 4.0, margin: 9, phaseB: 11 }).forEach((s) => { if (rnd() < density) out.push({ x: s.x + (rnd() - 0.5) * 2, z: s.z + (rnd() - 0.5) * 2, s: 0.8 + rnd() * 0.5 }) })
  for (const b of LAYOUT.blocks) {
    const cx = b.center[0], cz = -b.center[1], w = b.size[0] / 2 - 9, d = b.size[1] / 2 - 9
    let n = 0, want = 0
    if (b.kind === 'park') want = 70; else if (b.kind === 'axis_park') want = 44; else if (b.kind === 'landmark') want = 52
    want = Math.round(want * density)
    let tries = 0
    while (n < want && tries++ < want * 20) {
      const dx = (rnd() * 2 - 1) * w, dz = (rnd() * 2 - 1) * d
      if (b.kind === 'park' && (Math.hypot(dx, dz) < 24 || Math.abs(dx) < 4.5 || Math.abs(dz) < 4.5)) continue
      if (b.kind === 'axis_park' && Math.abs(dx) < 21) continue
      if (b.kind === 'landmark' && Math.hypot(dx, dz) < 88) continue
      out.push({ x: cx + dx, z: cz + dz, s: 0.75 + rnd() * 0.85 }); n++
    }
  }
  // real trees on building terraces / roof gardens (positions exported from Blender per design, placed per instance)
  const TT = LAYOUT.terrace_trees || {}
  for (const b of LAYOUT.buildings) {
    const arr = TT[b.type]; if (!arr) continue
    const r = (b.rot_deg * Math.PI) / 180, c = Math.cos(r), sn = Math.sin(r)
    for (const [lx, ly, lz] of arr) {
      if (rnd() > density + 0.25) continue
      out.push({ x: b.x + lx * c - ly * sn, z: -(b.y + lx * sn + ly * c), y: lz + 0.18, s: 0.3 + rnd() * 0.14, terrace: true })
    }
  }
  return out
}

const pushRing = (out, cx, cz, r, n, rnd, s = 1) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + rnd() * 0.2; out.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, s: s * (0.85 + rnd() * 0.5) }) } }

/** Shrubs (green) and flower beds (5 hues): sidewalk planting, park hedges, ponds, canal edges, plaza lawns. */
export function shrubSpots(density = 1) {
  const rnd = mulberry32(9)
  const green = [], flower = [[], [], [], [], []]
  const bed = (x, z, h, n = 3, spread = 1.6) => { for (let i = 0; i < n; i++) flower[h].push({ x: x + (rnd() - 0.5) * spread * 2, z: z + (rnd() - 0.5) * spread * 2, s: 0.7 + rnd() * 0.6 }) }
  streetSpots({ spacing: 8.5, edge: 5.7, margin: 9, phaseB: 4 }).forEach((sp) => {
    const r = rnd()
    if (r < 0.5 * density) green.push({ x: sp.x, z: sp.z, s: 0.8 + rnd() * 0.7 })
    else if (r < 0.78 * density) bed(sp.x, sp.z, Math.floor(rnd() * 5), 3, 1.1)
  })
  for (const b of LAYOUT.blocks) {
    const cx = b.center[0], cz = -b.center[1], w = b.size[0] / 2, d = b.size[1] / 2
    if (b.kind === 'park') {
      for (let x = -w + 9; x < w - 9; x += 3.4) { green.push({ x: cx + x, z: cz - d + 8.2, s: 1 }); green.push({ x: cx + x, z: cz + d - 8.2, s: 1 }) }
      for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; bed(cx + Math.cos(a) * 24, cz + Math.sin(a) * 24, k % 5, 4, 1.4) }
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) bed(cx + sx * 11, cz + sz * 11, Math.floor(rnd() * 5), 7, 3)
    } else if (b.kind === 'axis_park') {
      for (let z = -d + 16; z < d - 16; z += 6) for (const sx of [-1, 1]) bed(cx + sx * 13, cz + z, ((z / 6) | 0) & 3, 3, 1.3)
    } else if (b.kind === 'landmark') {
      for (let k = 0; k < 26; k++) { const a = rnd() * Math.PI * 2, rr = 90 + rnd() * 14; const x = Math.cos(a) * rr, z = Math.sin(a) * rr; if (Math.abs(x) < 78 && Math.abs(z) < 78) bed(cx + x, cz + z, k % 5, 5, 2) }
    }
  }
  const thin = (a) => a.filter((_, i) => (i % 100) / 100 < density)
  return { green: thin(green), flower: flower.map(thin) }
}

/** Straight walking segments: sidewalks (2 lanes per side), quay promenade, pier, park paths, plaza spokes. */
export function walkSegments() {
  const segs = []
  for (const r of ROADS) {
    const hw = r.width / 2
    const a0 = r.axis === 'x' ? r.lo : -r.hi, a1 = r.axis === 'x' ? r.hi : -r.lo
    const perps = r.axis === 'x' ? NS_X : EW_Z
    const cuts = perps.map((p) => [p.pos - p.w / 2 - 3, p.pos + p.w / 2 + 3]).sort((p, q) => p[0] - q[0])
    const free = []
    let cur = a0 + 6
    for (const [c0, c1] of cuts) { if (c0 > cur) free.push([cur, c0]); cur = Math.max(cur, c1) }
    if (cur < a1 - 6) free.push([cur, a1 - 6])
    for (const side of [-1, 1]) for (const off of [2.3, 5.0]) for (const [u0, u1] of free) {
      if (u1 - u0 < 14) continue
      if (r.axis === 'x') { const z = -r.pos + side * (hw + off); segs.push({ ax: u0, az: z, bx: u1, bz: z, y: 0.19 }) }
      else { const x = r.pos + side * (hw + off); segs.push({ ax: x, az: u0, bx: x, bz: u1, y: 0.19 }) }
    }
  }
  segs.push({ ax: -620, az: 388, bx: -10, bz: 388, y: 0.2 }, { ax: 10, az: 388, bx: 620, bz: 388, y: 0.2 })
  segs.push({ ax: -3.5, az: 402, bx: -3.5, bz: 486, y: 0.52 }, { ax: 3.5, az: 402, bx: 3.5, bz: 486, y: 0.52 })
  for (const b of LAYOUT.blocks) {
    const cx = b.center[0], cz = -b.center[1], w = b.size[0] / 2 - 9, d = b.size[1] / 2 - 9
    if (b.kind === 'park') { segs.push({ ax: cx - w, az: cz, bx: cx + w, bz: cz, y: 0.22 }, { ax: cx, az: cz - d, bx: cx, bz: cz + d, y: 0.22 }) }
    if (b.kind === 'axis_park') for (const sx of [-1, 1]) segs.push({ ax: cx + sx * 10, az: cz - d, bx: cx + sx * 10, bz: cz + d, y: 0.22 })
    if (b.kind === 'landmark') for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a); for (const o of [-2.5, 2.5]) segs.push({ ax: cx + c * 42 - s * o, az: cz + s * 42 + c * o, bx: cx + c * 78 - s * o, bz: cz + s * 78 + c * o, y: 0.26 }) }
  }
  return segs
}
