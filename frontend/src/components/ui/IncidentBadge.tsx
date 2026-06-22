import { ShieldAlert } from 'lucide-react'
import type { EventCategory } from '../../types'

/** Afișează badge INCIDENT (mov intens). Pentru EVENT/ALERT nu randează nimic. */
export default function EventCategoryBadge({ category }: { category: EventCategory | null }) {
  if (category !== 'INCIDENT') return null
  return (
    <span className="badge-incident">
      <ShieldAlert size={11} />
      Incident
    </span>
  )
}
