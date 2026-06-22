import type { RiskLevel } from '../../types'
import { riskColors, riskLabel } from '../../utils/risk'

export default function RiskBadge({ level }: { level: RiskLevel | null }) {
  if (!level) return <span className="text-gray-500 text-xs">—</span>
  return <span className={riskColors[level]}>{riskLabel[level]}</span>
}
