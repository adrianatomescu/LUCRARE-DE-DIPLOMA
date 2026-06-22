interface MiniLineChartProps {
  data: number[]
  color?: string
  height?: number
}

/** Line chart minimal cu fill-gradient, în SVG pur. */
export default function MiniLineChart({
  data,
  color = '#38bdf8',
  height = 48,
}: MiniLineChartProps) {
  const width = 130
  if (data.length < 2) {
    return <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height }} />
  }

  const max = Math.max(...data)
  const min = Math.min(...data)
  const span = max - min || 1
  const stepX = width / (data.length - 1)

  const normalize = (v: number) => height - 4 - ((v - min) / span) * (height - 8)

  const points = data.map((v, i) => `${i * stepX},${normalize(v)}`).join(' ')
  const fillPath =
    `M 0,${normalize(data[0])} ` +
    data.map((v, i) => `L ${i * stepX},${normalize(v)}`).join(' ') +
    ` L ${width},${height} L 0,${height} Z`

  const gradId = `lg-${color.replace('#', '')}`

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height }} preserveAspectRatio="none">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.4} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={fillPath} fill={`url(#${gradId})`} />
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      <circle cx={(data.length - 1) * stepX} cy={normalize(data[data.length - 1])} r={3} fill={color} />
    </svg>
  )
}
