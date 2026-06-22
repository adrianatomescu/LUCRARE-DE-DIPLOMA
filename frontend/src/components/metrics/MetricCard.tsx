import { useState } from 'react'
import type { ReactNode } from 'react'
import MiniBarChart from '../charts/MiniBarChart'
import MiniLineChart from '../charts/MiniLineChart'

interface MetricCardProps {
  icon: ReactNode
  iconColor: string        // ex: '#7c3aed'
  value: string | number
  label: string
  sublabel?: string
  chartData: number[]
  chartType?: 'bar' | 'line'
  chartColor?: string
  highlightIndex?: number
}

export default function MetricCard({
  icon, iconColor, value, label, sublabel,
  chartData, chartType = 'bar', chartColor, highlightIndex,
}: MetricCardProps) {
  const [hovered, setHovered] = useState(false)
  const color = chartColor || iconColor

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background: 'var(--bg-card)',
        border: `1px solid ${hovered ? 'rgba(124,58,237,0.45)' : 'var(--border)'}`,
        borderRadius: 12,
        padding: 16,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        transform: hovered ? 'translateY(-2px)' : 'translateY(0)',
        boxShadow: hovered ? '0 14px 30px -18px rgba(124,58,237,0.65)' : 'none',
        transition: 'border-color 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div
          style={{
            width: 36, height: 36, borderRadius: 9,
            background: `${iconColor}20`,
            color: iconColor,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {icon}
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.1 }}>
            {value}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{label}</div>
        </div>
      </div>

      {chartType === 'bar'
        ? <MiniBarChart data={chartData} color={color} highlightIndex={highlightIndex} />
        : <MiniLineChart data={chartData} color={color} />}

      {sublabel && (
        <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: -4 }}>{sublabel}</div>
      )}
    </div>
  )
}
