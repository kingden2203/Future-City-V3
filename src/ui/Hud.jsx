import { useMemo } from 'react'
import { MODES, useCity } from '../store'
import { PRESETS } from '../scene/CameraRig'
import { CATALOG, LANDMARKS } from '../data/catalog'
import { LAYOUT } from '../lib/roads'
import { aqiColor, buildingStats, infraReading, INFRA_TYPES } from '../lib/sim'
import { dayPhase, fmtTime } from '../lib/sky'
import { Num, Spark } from './Widgets'

const SimTag = () => <span className="sim-tag">SIMULATED DATA</span>

function TopBar() {
  const time = useCity((s) => s.time)
  const mode = useCity((s) => s.mode)
  const temp = 17 + 9 * Math.max(0, Math.sin(((time - 6) / 12) * Math.PI)) - (time > 21 || time < 5 ? 2 : 0)
  const label = MODES.find((m) => m.id === mode)?.label
  return (
    <div className="top glass">
      <div className="logo">FUTURE<span>CITY</span></div>
      <div className="top-mid">
        <div><small>SIM TIME</small><b>{fmtTime(time)}</b><em>{dayPhase(time)}</em></div>
        <div><small>WEATHER</small><b>{temp.toFixed(0)}°C</b><em>Clear · light wind</em></div>
        <div><small>CITY STATUS</small><b className="ok">NOMINAL</b><em>{label}</em></div>
      </div>
      <SimTag />
    </div>
  )
}

function ModeNav() {
  const mode = useCity((s) => s.mode)
  const setMode = useCity((s) => s.setMode)
  return (
    <div className="left glass">
      <div className="panel-title">CITY MODES</div>
      {MODES.map((m) => (
        <button key={m.id} className={'mode' + (mode === m.id ? ' on' : '')} onClick={() => setMode(m.id)}>
          <span>{m.n}</span>{m.label}
        </button>
      ))}
    </div>
  )
}

function Row({ k, v, ok }) {
  return <div className="row"><span>{k}</span><b className={ok === false ? 'bad' : ''}>{v}</b></div>
}

function BuildingPanel() {
  const sel = useCity((s) => s.selected)
  const q = useCity((s) => Math.floor(s.time * 4) / 4)
  const ctl = useCity((s) => s.ctl)
  const cat = CATALOG[sel.type]
  const c = ctl[sel.id] || {}
  const st = buildingStats(sel.id, cat, q, c)
  const toggle = useCity((s) => s.toggleCtl)
  return (
    <div className="card">
      <div className="card-h"><b>{cat.name}</b><button className="x" onClick={() => useCity.getState().clearSel()}>×</button></div>
      <div className="sub">{cat.fn} · lot {sel.lot}</div>
      <div className="grid2">
        <Row k="Height" v={`${cat.h} m`} /><Row k="Floors" v={st.floors} />
        <Row k="Energy use" v={`${st.energyKw.toLocaleString()} kW`} /><Row k="Solar output" v={`${st.solarKw.toLocaleString()} kW`} />
        <Row k="Occupancy" v={`${st.occupancyPct}%`} /><Row k="People inside" v={st.people.toLocaleString()} />
      </div>
      <div className="meter"><i style={{ width: `${st.occupancyPct}%` }} /></div>
      <div className="panel-title sm">SMART INFRASTRUCTURE <SimTag /></div>
      {st.systems.map((s) => <div key={s.k} className="sys"><i className={s.ok ? 'dot ok' : 'dot bad'} />{s.k}<em>{s.ok ? s.note || 'online' : 'off'}</em></div>)}
      <div className="panel-title sm">CONTROLS</div>
      <button className={'toggle' + (c.lights === false ? '' : ' on')} onClick={() => toggle(sel.id, 'lights')}>Smart lighting<em>{c.lights === false ? 'OFF' : 'ON'}</em></button>
      <button className={'toggle' + (c.eco ? ' on' : '')} onClick={() => toggle(sel.id, 'eco')}>HVAC eco mode<em>{c.eco ? 'ON (-12%)' : 'OFF'}</em></button>
      <button className={'toggle' + (c.solar === false ? '' : ' on')} onClick={() => toggle(sel.id, 'solar')} disabled={!cat.solar}>Rooftop solar feed<em>{!cat.solar ? 'n/a' : c.solar === false ? 'OFF' : 'ON'}</em></button>
      {sel.id === 'CentralTower' && <div className="note">Smart lighting also switches the tower's window lights in the 3D view.</div>}
      <div className="btns"><button onClick={() => sel.box && useCity.getState().requestFly(sel.box)}>Focus camera</button><button onClick={() => useCity.getState().setCam('aerial')}>Return to city</button></div>
    </div>
  )
}

function InfraPanel() {
  const n = useCity((s) => s.infraSel)
  const q = useCity((s) => Math.floor(s.time * 4) / 4)
  return (
    <div className="card">
      <div className="card-h"><b>{n.label}</b><button className="x" onClick={() => useCity.getState().clearSel()}>×</button></div>
      <div className="sub">Node #{n.idx} · x {Math.round(n.x)} / z {Math.round(n.z)} <SimTag /></div>
      {infraReading(n, q).map(([k, v]) => <Row key={k} k={k} v={v} />)}
      <div className="sys"><i className="dot ok" />Link to city network<em>online</em></div>
    </div>
  )
}

function Landmarks() {
  const items = useMemo(() => LANDMARKS.map((t) => {
    const c = CATALOG[t]
    if (t === 'CentralTower') return { t, c, id: 'CentralTower', lot: 'CORE', box: [0, 242, 0, 76, 484, 76] }
    const b = LAYOUT.buildings.filter((x) => x.type === t).sort((p, q) => Math.hypot(p.x, p.y) - Math.hypot(q.x, q.y))[0]
    return { t, c, id: `${t}__${b.lot}`, lot: b.lot, box: [b.x, c.h / 2, -b.y, 60, c.h, 60] }
  }), [])
  return (
    <div className="card">
      <div className="card-h"><b>Landmarks</b></div>
      <div className="sub">Click a building in the city, or pick one:</div>
      <div className="list">
        {items.map((i) => (
          <button key={i.id} onClick={() => { useCity.getState().select({ id: i.id, type: i.t, lot: i.lot, box: i.box }); useCity.getState().requestFly(i.box) }}>
            {i.c.name}<em>{i.c.h} m</em>
          </button>
        ))}
      </div>
    </div>
  )
}

function ModeInfo({ mode }) {
  const m = MODES.find((x) => x.id === mode)
  return (
    <div className="card">
      <div className="card-h"><b>{m.label}</b></div>
      <div className="sub">{m.hint}</div>
      {mode === 'traffic' && <div className="legend"><i style={{ background: '#35e08a' }} />free flow<i style={{ background: '#e8e04a' }} />slowing<i style={{ background: '#ff4a4a' }} />congested</div>}
      {mode === 'traffic' && <div className="note">Vehicles are placeholder boxes driven by a real car-following + signal simulation (final vehicle models come later).</div>}
      {mode === 'underground' && <div className="legend"><i style={{ background: '#2aa8ff' }} />Blue<i style={{ background: '#3be08a' }} />Green<i style={{ background: '#ffb23c' }} />Amber<i style={{ background: '#c58bff' }} />Violet</div>}
      {mode === 'underground' && <div className="note">Tunnels, stations and trains are procedural placeholders (chevrons show direction of travel).</div>}
      {mode === 'solar' && <div className="note">Pulses travel from each rooftop installation to the central energy hub; brightness follows the sun.</div>}
      {mode === 'infra' && <div className="legend wrap">{INFRA_TYPES.map((t) => <span key={t.k}><i style={{ background: t.c }} />{t.label}</span>)}</div>}
      {mode === 'environment' && <div className="legend"><i style={{ background: '#35e08a' }} />Good<i style={{ background: '#e8e04a' }} />Moderate<i style={{ background: '#ff9a3c' }} />Poor<i style={{ background: '#ff4a4a' }} />Unhealthy</div>}
    </div>
  )
}

function Dashboard() {
  const s = useCity((x) => x.stats)
  const h = useCity((x) => x.hist)
  return (
    <div className="dash">
      <div className="panel-title">CITY DASHBOARD <SimTag /></div>
      <div className="kpis">
        <div><small>Population</small><b><Num value={s.pop} /></b></div>
        <div><small>Active buildings</small><b><Num value={s.buildings} />/85</b></div>
        <div><small>Traffic</small><b><Num value={s.vehicles} /> veh</b><em>{s.avgSpeed} km/h · {s.traffic}% slow</em><Spark data={h.traffic} color="#ff9a3c" /></div>
        <div><small>Energy production</small><b><Num value={s.prod} decimals={1} /> MW</b><Spark data={h.prod} data2={h.cons} /></div>
        <div><small>Energy consumption</small><b><Num value={s.cons} decimals={1} /> MW</b></div>
        <div><small>Renewable share</small><b><Num value={s.ren} suffix="%" /></b></div>
        <div><small>Air quality index</small><b style={{ color: aqiColor(s.aqi) }}><Num value={s.aqi} /></b><Spark data={h.aqi} color={aqiColor(s.aqi)} /></div>
        <div><small>Public transport</small><b><Num value={s.transit} /> pax/h</b></div>
      </div>
    </div>
  )
}

function RightPanel() {
  const mode = useCity((s) => s.mode)
  const sel = useCity((s) => s.selected)
  const infra = useCity((s) => s.infraSel)
  return (
    <div className="right glass">
      {sel ? <BuildingPanel /> : infra ? <InfraPanel /> : mode === 'explorer' ? <Landmarks /> : <ModeInfo mode={mode} />}
      <Dashboard />
    </div>
  )
}

function BottomBar() {
  const time = useCity((s) => s.time)
  const playing = useCity((s) => s.playing)
  const speed = useCity((s) => s.speed)
  const cam = useCity((s) => s.camPreset)
  const quality = useCity((s) => s.quality)
  const st = useCity.getState()
  const fs = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.() }
  return (
    <div className="bottom glass">
      <div className="grp">
        <button className="ic" onClick={() => st.setPlaying(!playing)}>{playing ? '❚❚' : '▶'}</button>
        <input type="range" min="0" max="24" step="0.05" value={time} onChange={(e) => st.setTime(parseFloat(e.target.value))} />
        <b className="clock">{fmtTime(time)}</b>
        {[1, 4, 16].map((x) => <button key={x} className={'chip' + (speed === x ? ' on' : '')} onClick={() => st.setSpeed(x)}>{x}×</button>)}
      </div>
      <div className="grp cams">
        {Object.entries(PRESETS).map(([k, p]) => <button key={k} className={'chip' + (cam === k ? ' on' : '')} onClick={() => st.setCam(k)}>{p.label}</button>)}
      </div>
      <div className="grp">
        <select value={quality} onChange={(e) => st.setQuality(e.target.value)}>
          <option value="low">Low</option><option value="medium">Medium</option><option value="high">High (shadows)</option>
        </select>
        <button className="chip" onClick={fs}>⛶</button>
      </div>
    </div>
  )
}

function Hover() {
  const h = useCity((s) => s.hovered)
  const mode = useCity((s) => s.mode)
  if (!h || (mode !== 'overview' && mode !== 'explorer')) return null
  const c = CATALOG[h.type]
  return <div className="hover glass">{c ? c.name : h.type} <em>{c ? `${c.h} m` : ''}</em></div>
}

export default function Hud() {
  return (
    <div className="hud">
      <TopBar /><ModeNav /><RightPanel /><BottomBar /><Hover />
    </div>
  )
}
