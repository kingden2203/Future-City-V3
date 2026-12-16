import { useEffect, useRef, useState } from 'react'

/** Number that eases towards its target value. */
export function Num({ value, decimals = 0, suffix = '' }) {
  const [v, setV] = useState(value)
  const cur = useRef(value)
  useEffect(() => {
    let raf
    const tick = () => {
      cur.current += (value - cur.current) * 0.12
      if (Math.abs(value - cur.current) < Math.pow(10, -decimals) / 2) cur.current = value
      setV(cur.current)
      if (cur.current !== value) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, decimals])
  return <>{v.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}{suffix}</>
}

export function Spark({ data, color = '#35e0ff', data2, color2 = '#ff9a3c', w = 120, h = 30 }) {
  const all = [...data, ...(data2 || [])].filter((x) => Number.isFinite(x))
  if (all.length < 2) return <svg width={w} height={h} />
  const lo = Math.min(...all), hi = Math.max(...all) || 1
  const path = (d) => d.map((y, i) => `${i ? 'L' : 'M'}${(i / Math.max(1, d.length - 1)) * w},${h - 2 - ((y - lo) / (hi - lo || 1)) * (h - 4)}`).join(' ')
  return (
    <svg width={w} height={h} className="spark">
      <path d={path(data)} fill="none" stroke={color} strokeWidth="1.6" />
      {data2 && <path d={path(data2)} fill="none" stroke={color2} strokeWidth="1.6" />}
    </svg>
  )
}
