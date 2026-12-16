import { useEffect, useRef, useState } from 'react'
import { useProgress } from '@react-three/drei'
import gsap from 'gsap'
import { useCity } from '../store'

/** Loading bar -> cinematic title -> ENTER CITY. The 3D camera drifts over the skyline behind it. */
export default function Intro() {
  const { progress, active } = useProgress()
  const entered = useCity((s) => s.entered)
  const [ready, setReady] = useState(false)
  const root = useRef(), title = useRef()

  useEffect(() => { if (!active && progress >= 100) { const t = setTimeout(() => setReady(true), 500); return () => clearTimeout(t) } }, [active, progress])
  useEffect(() => {
    if (!ready || !title.current) return
    gsap.fromTo(title.current.children, { y: 28, opacity: 0 }, { y: 0, opacity: 1, duration: 1.4, stagger: 0.28, ease: 'power3.out' })
  }, [ready])
  const enter = () => {
    gsap.to(root.current, { opacity: 0, duration: 1.1, ease: 'power2.inOut', onComplete: () => useCity.getState().setEntered() })
  }
  if (entered) return null
  return (
    <div ref={root} className="intro">
      {!ready ? (
        <div className="loader">
          <div className="loader-title">FUTURE CITY</div>
          <div className="loader-bar"><i style={{ width: `${Math.min(100, progress)}%` }} /></div>
          <div className="loader-pct">Loading city assets… {Math.round(progress)}%</div>
        </div>
      ) : (
        <div ref={title} className="intro-title">
          <div className="eyebrow">THE NEXT GENERATION SMART CITY EXPERIENCE</div>
          <h1>FUTURE CITY</h1>
          <p>A living digital twin: 484 m central tower, 84 buildings, elevated expressway, metro and a simulated grid.</p>
          <button className="enter" onClick={enter}>ENTER CITY</button>
          <div className="sim-note">All data shown is simulated.</div>
        </div>
      )}
    </div>
  )
}
