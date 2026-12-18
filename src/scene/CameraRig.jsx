import { useEffect, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { useCity } from '../store'

gsap.ticker.lagSmoothing(0)   // camera flights stay strictly time-based even when frames are slow

export const PRESETS = {
  aerial:  { pos: [-950, 420, 950], target: [0, 150, 0], label: 'Aerial' },
  skyline: { pos: [80, 60, 1000], target: [0, 175, 0], label: 'Skyline' },
  street:  { pos: [-96, 1.9, 285], target: [-40, 45, -120], label: 'Street' },
  tower:   { pos: [200, 250, 260], target: [0, 240, 0], label: 'Tower' },
  highway: { pos: [-700, 16, -100], target: [-300, 12, -100], label: 'Highway' },
  under:   { pos: [-330, 95, 330], target: [0, -18, 0], label: 'Underground' },
  ride:    { pos: [-880, 14, -100], target: [-790, 12, -100], label: 'Ride' },
  free:    { label: 'Free' },
}

/** Cinematic camera: intro drift, GSAP fly-to for presets and selected buildings, highway ride. */
export default function CameraRig() {
  const { camera, controls, gl } = useThree()
  const entered = useCity((s) => s.entered)
  const preset = useCity((s) => s.camPreset)
  const nonce = useCity((s) => s.camNonce)
  const flyTo = useCity((s) => s.flyTo)
  const tl = useRef(null)

  const kill = () => { if (tl.current) { tl.current.kill(); tl.current = null } }
  const fly = (pos, target, dur = 3.2, onDone) => {
    if (!controls) return
    kill(); controls.enabled = false
    tl.current = gsap.timeline({ onUpdate: () => controls.update(), onComplete: () => { controls.update(); controls.enabled = true; onDone && onDone() } })
    tl.current.to(camera.position, { x: pos[0], y: pos[1], z: pos[2], duration: dur, ease: 'power3.inOut' }, 0)
    tl.current.to(controls.target, { x: target[0], y: target[1], z: target[2], duration: dur, ease: 'power3.inOut' }, 0)
  }

  useEffect(() => { window.__fly = (pos, target, dur = 2) => fly(pos, target, dur); window.__cam = camera })   // debug/testing handle

  // intro: slow drift over the water while the title screen is shown
  useEffect(() => {
    if (!controls || entered) return
    controls.enabled = false
    camera.position.set(240, 60, 1200); controls.target.set(0, 170, 0)
    const t = gsap.to(camera.position, { x: -260, y: 130, z: 930, duration: 28, ease: 'sine.inOut', yoyo: true, repeat: -1, onUpdate: () => camera.lookAt(0, 170, 0) })
    return () => t.kill()
  }, [controls, entered, camera])

  useEffect(() => {
    if (!controls || !entered) return
    const p = PRESETS[preset]
    if (!p || !p.pos) { kill(); controls.enabled = true; return }
    if (preset === 'ride') {
      fly(p.pos, p.target, 2.2, () => {
        controls.enabled = false
        const stop = () => { kill(); controls.enabled = true; gl.domElement.removeEventListener('pointerdown', stop) }
        gl.domElement.addEventListener('pointerdown', stop)
        tl.current = gsap.to(camera.position, {
          x: 880, duration: 80, ease: 'none',
          onUpdate: () => { controls.target.set(camera.position.x + 90, 12, -100); camera.lookAt(controls.target) },
        })
      })
    } else fly(p.pos, p.target, preset === 'aerial' && nonce === 1 ? 5 : 3)
    return kill
    // eslint-disable-next-line
  }, [controls, entered, preset, nonce])

  // focus on a selected building / tower
  useEffect(() => {
    if (!controls || !flyTo) return
    const [cx, cy, cz, sx, sy, sz] = flyTo.box
    const dx = camera.position.x - cx, dz = camera.position.z - cz
    const l = Math.hypot(dx, dz) || 1
    const dist = Math.max(sx, sz, sy * 0.7) * 1.5 + 90
    fly([cx + (dx / l) * dist, Math.max(10, cy + sy * 0.3 + 25), cz + (dz / l) * dist], [cx, cy - sy * 0.05, cz], 2.4)
    // eslint-disable-next-line
  }, [flyTo])

  return null
}
