import { useEffect } from 'react'
import { useCity } from './store'
import CityCanvas from './scene/CityCanvas'
import Intro from './ui/Intro'
import Hud from './ui/Hud'
import { LAYOUT } from './lib/roads'
import { CATALOG } from './data/catalog'
import { aqiAt, buildingStats } from './lib/sim'
import { live } from './lib/live'

const bell = (t, c, w) => Math.exp(-Math.pow((t - c) / w, 2))

function computeStats(state) {
  const t = state.time
  let cons = 0, prod = 0
  for (const b of LAYOUT.buildings) {
    const id = `${b.type}__${b.lot}`
    const s = buildingStats(id, CATALOG[b.type], t, state.ctl[id])
    cons += s.energyKw; prod += s.solarKw
  }
  cons += buildingStats('CentralTower', CATALOG.CentralTower, t, state.ctl.CentralTower).energyKw
  const wind = 1.1 * (0.6 + 0.4 * Math.sin(t * 0.7))
  const consMW = cons / 1000, prodMW = prod / 1000 + wind
  let aq = 0
  for (const b of LAYOUT.blocks) aq += aqiAt(b.center[0], -b.center[1], t, b.kind === 'park' || b.kind === 'axis_park')
  aq = Math.round(aq / LAYOUT.blocks.length)
  const rush = bell(t, 8.4, 2) + bell(t, 18, 2.4)
  return {
    pop: 412380 + Math.round(1500 * Math.sin(t * 0.5)), buildings: LAYOUT.buildings.length + 1,
    traffic: live.congestion, vehicles: live.vehicles, avgSpeed: live.avgSpeed,
    prod: prodMW, cons: consMW, ren: Math.min(100, Math.round(35 + 65 * prodMW / consMW)),
    aqi: aq, transit: Math.round(18000 + 26000 * rush),
  }
}

export default function App() {
  const entered = useCity((s) => s.entered)
  useEffect(() => {          // simulation clock: 1 real second = 3 sim minutes at 1x
    const id = setInterval(() => {
      const s = useCity.getState()
      if (s.playing && s.entered) s.setTime((s.time + 0.005 * s.speed) % 24)
    }, 100)
    return () => clearInterval(id)
  }, [])
  useEffect(() => {          // dashboard values refresh once per second
    const tick = () => useCity.getState().setStats(computeStats(useCity.getState()))
    tick(); const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [])
  return (
    <>
      <CityCanvas />
      <Intro />
      {entered && <Hud />}
    </>
  )
}
