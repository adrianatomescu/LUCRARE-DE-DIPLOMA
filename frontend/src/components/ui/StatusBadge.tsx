import type { AlertStatus } from '../../types'
import { statusColors, statusLabel } from '../../utils/risk'

export default function StatusBadge({ status }: { status: AlertStatus }) {
  return <span className={statusColors[status]}>{statusLabel[status]}</span>
}
