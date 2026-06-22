interface MiniBarChartProps {
  data: number[]
  color?: string
  highlightIndex?: number
  height?: number
}

/** Bar chart minimal în SVG pur — mai rapid decât Recharts pentru carduri mici. */
export default function MiniBarChart({
  data,
  color = '#7c3aed',
  highlightIndex,
  height = 48,
}: MiniBarChartProps) {
  const max = Math.max(...data, 1)
  const barW = 10
  const gap = 14
  const width = Math.max(data.length * gap, 1)

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height }} preserveAspectRatio="none">
      {data.map((v, i) => {
        const barH = Math.max((v / max) * (height - 4), 2)
        const isHighlight = highlightIndex === i
        return (
          <rect
            key={i}
            x={i * gap}
            y={height - barH}
            width={barW}
            height={barH}
            rx={2}
            fill={color}
            opacity={highlightIndex === undefined ? 0.7 : isHighlight ? 1 : 0.4}
          />
        )
      })}
    </svg>
  )
}
