function getScoreColor(value: number): string {
  if (value < 40) return 'var(--score-good)'      // scor mic de risc = bine
  if (value < 70) return 'var(--score-warning)'
  return 'var(--score-critical)'                  // scor mare de risc = critic
}

interface ScoreBarProps {
  value: number          // 0–100 (risk score)
  /** Inversează semantica culorii (scor mic = bine). Implicit true pentru risc. */
  showValue?: boolean
}

/** Bară de progres pentru risk score — culoare semantică în funcție de valoare. */
export default function ScoreBar({ value, showValue = true }: ScoreBarProps) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 120 }}>
      <div
        style={{
          flex: 1,
          height: 7,
          borderRadius: 4,
          background: 'var(--bg-element)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${v}%`,
            height: '100%',
            borderRadius: 4,
            background: getScoreColor(v),
            transition: 'width 0.4s ease',
          }}
        />
      </div>
      {showValue && (
        <span style={{ fontSize: 11, color: 'var(--text-secondary)', minWidth: 28, fontFamily: 'monospace' }}>
          {Math.round(v)}
        </span>
      )}
    </div>
  )
}
