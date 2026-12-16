import { create } from 'zustand'

export const MODES = [
  { id: 'overview',    n: '01', label: 'City Overview',          hint: 'Orbit the whole city. Use the camera presets below.' },
  { id: 'explorer',    n: '02', label: 'Building Explorer',      hint: 'Hover and click any building to inspect and control it.' },
  { id: 'underground', n: '03', label: 'Underground Transport',  hint: 'Ground fades to reveal metro tunnels, stations and trains.' },
  { id: 'traffic',     n: '04', label: 'Traffic Simulation',     hint: 'Live vehicles, signals and congestion on every road.' },
  { id: 'solar',       n: '05', label: 'Solar Energy',           hint: 'Rooftop solar output flowing into the central grid.' },
  { id: 'infra',       n: '06', label: 'Smart Infrastructure',   hint: 'IoT sensors and the city network. Click a node.' },
  { id: 'environment', n: '07', label: 'Environmental Monitor',  hint: 'Air quality across the city, wind and sensor beams.' },
]

export const useCity = create((set, get) => ({
  entered: false, started: false,
  mode: 'overview', camPreset: 'aerial', camNonce: 0,
  time: 17.1, playing: true, speed: 1,
  quality: 'medium',
  hovered: null,            // { id, type }
  selected: null,           // { id, type, lot } for buildings
  infraSel: null,           // selected IoT node
  flyTo: null,              // { box:[cx,cy,cz,sx,sy,sz], nonce }
  ctl: {},                  // per-building control toggles { [id]: {lights, eco, solar} }
  stats: { pop: 0, buildings: 85, traffic: 0, prod: 0, cons: 0, ren: 0, aqi: 0, transit: 0, vehicles: 0, avgSpeed: 0 },
  hist: { prod: [], cons: [], aqi: [], traffic: [] },
  setEntered: () => set({ entered: true, camPreset: 'aerial', camNonce: get().camNonce + 1 }),
  setMode: (mode) => set({ mode, selected: mode === 'explorer' ? get().selected : null, infraSel: null, ...(mode === 'underground' ? { camPreset: 'under', camNonce: get().camNonce + 1 } : {}) }),
  setCam: (camPreset) => set({ camPreset, camNonce: get().camNonce + 1 }),
  setTime: (time) => set({ time }),
  setPlaying: (playing) => set({ playing }),
  setSpeed: (speed) => set({ speed }),
  setQuality: (quality) => set({ quality }),
  setHovered: (hovered) => set({ hovered }),
  select: (selected) => set({ selected, infraSel: null }),
  setInfra: (infraSel) => set({ infraSel, selected: null }),
  clearSel: () => set({ selected: null, infraSel: null, flyTo: null }),
  requestFly: (box) => set({ flyTo: { box, nonce: Math.random() } }),
  toggleCtl: (id, key) => {
    const c = get().ctl, cur = c[id] || {}
    const val = key === 'eco' ? !cur.eco : cur[key] === false
    set({ ctl: { ...c, [id]: { ...cur, [key]: key === 'eco' ? val : val } } })
  },
  setStats: (stats) => set((s) => {
    const push = (a, v) => [...a.slice(-39), v]
    return { stats: { ...s.stats, ...stats }, hist: { prod: push(s.hist.prod, stats.prod), cons: push(s.hist.cons, stats.cons), aqi: push(s.hist.aqi, stats.aqi), traffic: push(s.hist.traffic, stats.traffic) } }
  }),
}))
