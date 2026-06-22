import { AlertTriangle } from 'lucide-react'

export default function PriorityBadge() {
  return (
    <span className="badge-priority">
      <AlertTriangle size={11} />
      Priority
    </span>
  )
}
