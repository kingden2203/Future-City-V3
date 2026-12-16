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
  return out
}
