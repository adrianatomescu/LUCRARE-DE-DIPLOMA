import { useEffect, useState } from 'react'
import { animate } from 'framer-motion'

interface GaugeProps {
  value: number          // 0–100
  numSegments?: number
  label?: string
  animateOnMount?: boolean
}

/**
 * Gauge semicircular segmentat (stil Fortexa). Fiecare segment este un dreptunghi
 * SVG poziționat și rotit radial pe un arc de 180°.
 */
export default function GaugeChart({
  value,
  numSegments = 22,
  label = 'Security Score',
  animateOnMount = true,
}: GaugeProps) {
  const [display, setDisplay] = useState(animateOnMount ? 0 : value)

  useEffect(() => {
    if (!animateOnMount) { setDisplay(value); return }
    const controls = animate(0, value, {
      duration: 1.2,
      ease: 'easeOut',
      onUpdate: v => setDisplay(Math.round(v)),
    })
    return () => controls.stop()
  }, [value, animateOnMount])

  const CX = 110, CY = 96, R = 72
  const SEG_W = 9, SEG_H = 24
  const filled = Math.round((display / 100) * numSegments)

  const segments = Array.from({ length: numSegments }, (_, i) => {
    const deg = 180 - (i / numSegments) * 180 - 90 / numSegments
    const rad = (deg * Math.PI) / 180
    const x = CX + R * Math.cos(rad)
    const y = CY - R * Math.sin(rad)
    const rot = 90 - deg

    const t = i / (numSegments - 1)
    const hue = Math.round(285 - t * 55)        // violet → pink
    const lightness = Math.round(55 + t * 10)
    const fill = i < filled ? `hsl(${hue}, 78%, ${lightness}%)` : 'var(--bg-element)'

    return (
      <rect
        key={i}
        x={-SEG_W / 2}
        y={-SEG_H / 2}
        width={SEG_W}
        height={SEG_H}
        rx={2.5}
        fill={fill}
        transform={`translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${rot.toFixed(1)})`}
      />
    )
  })

  const scoreColor =
    display < 40 ? 'var(--score-critical)' :
    display < 70 ? 'var(--score-warning)'  :
                   'var(--score-good)'

  return (
    <svg viewBox="0 0 220 140" preserveAspectRatio="xMidYMid meet" style={{ width: '100%', display: 'block' }}>
      {segments}
      <text x={CX} y={CY - 10} textAnchor="middle" fill="var(--text-secondary)" fontSize={10}>
        {label}
      </text>
      <text x={CX} y={CY + 26} textAnchor="middle" fill={scoreColor} fontSize={30} fontWeight={700}>
        {display}%
      </text>
      <text x={14} y={136} fill="var(--text-muted)" fontSize={9}>0</text>
      <text x={206} y={136} fill="var(--text-muted)" fontSize={9} textAnchor="end">100</text>
    </svg>
  )
}
