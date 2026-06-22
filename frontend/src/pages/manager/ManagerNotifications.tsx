import { useEffect, useState } from 'react'
import { ShieldAlert, UserCheck, CheckCheck } from 'lucide-react'
import { getAlerts } from '../../api/alerts'
import { getManagerAlerts, markAllRead, type ManagerAlertItem } from '../../api/managerAlerts'
import type { Alert } from '../../types'
import RiskBadge from '../../components/ui/RiskBadge'
import EventCategoryBadge from '../../components/ui/IncidentBadge'
import { formatDate } from '../../utils/risk'

export default function ManagerNotifications() {
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [assignments, setAssignments] = useState<ManagerAlertItem[]>([])
  const [loading, setLoading] = useState(true)

  const load = () => {
    Promise.all([
      getAlerts({ event_category: 'INCIDENT' }),
      getManagerAlerts(),
    ]).then(([a, m]) => {
      setAlerts(a.data)
      setAssignments(m.data)
      setLoading(false)
    })
  }
  useEffect(() => { load() }, [])

  const handleMarkAllRead = async () => {
    await markAllRead()
    load()
  }

  const unreadCount = assignments.filter(a => !a.is_read).length

  return (
    <div className="p-6">
      <div className="flex items-center gap-3 mb-6">
        <ShieldAlert size={22} className="text-red-400" />
        <h1 className="text-2xl font-bold gradient-text">Notificări</h1>
      </div>

      {/* Atribuiri către analiști */}
      <div className="card p-0 overflow-hidden mb-6">
        <div className="px-5 py-4 border-b border-line flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserCheck size={16} className="text-primary-400" />
            <h2 className="text-sm font-semibold text-gray-200">Atribuiri către Analiști</h2>
            {unreadCount > 0 && <span className="badge-progress">{unreadCount} noi</span>}
          </div>
          {unreadCount > 0 && (
            <button onClick={handleMarkAllRead} className="btn-secondary text-xs flex items-center gap-1.5 px-3 py-1.5">
              <CheckCheck size={13} /> Marchează toate citite
            </button>
          )}
        </div>
        {loading ? (
          <div className="text-center text-gray-500 py-8">Se încarcă...</div>
        ) : assignments.length === 0 ? (
          <div className="text-center text-gray-500 py-8">Nicio atribuire recentă</div>
        ) : (
          <div className="divide-y divide-line-subtle max-h-96 overflow-y-auto">
            {assignments.map(a => (
              <div key={a.id} className={`px-5 py-3 flex items-center justify-between gap-4 ${!a.is_read ? 'bg-primary-500/5' : ''}`}>
                <div className="min-w-0 flex items-center gap-2">
                  {!a.is_read && <div className="w-1.5 h-1.5 rounded-full bg-primary-400 flex-shrink-0" />}
                  <div className="min-w-0">
                    <div className="text-gray-200 text-sm truncate">{a.message}</div>
                    <div className="text-xs text-gray-500">{formatDate(a.created_at)}</div>
                  </div>
                </div>
                {a.risk_level && <RiskBadge level={a.risk_level as any} />}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Incidente critice */}
      <div className="mb-3">
        <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Incidente Critice ({alerts.length})</h2>
        <p className="text-gray-500 text-xs mt-1">Escaladate automat către management, read-only.</p>
      </div>

      {loading ? (
        <div className="text-gray-500 text-center py-12">Se încarcă...</div>
      ) : alerts.length === 0 ? (
        <div className="card text-center text-gray-500 py-12">Nu există notificări critice</div>
      ) : (
        <div className="space-y-3">
          {alerts.map(a => (
            <div key={a.id} className="card flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="text-gray-100 font-medium">{a.title}</span>
                  <RiskBadge level={a.risk_level} />
                  <EventCategoryBadge category={a.event_category} />
                </div>
                {a.bank_account && (
                  <div className="text-xs text-gray-500">
                    Cont afectat: <span className="font-mono text-gray-400">{a.bank_account.account_number}</span> · {a.bank_account.owner_name}
                  </div>
                )}
                {a.recommended_action && (
                  <div className="text-xs text-gray-400 mt-1">Recomandare: {a.recommended_action}</div>
                )}
              </div>
              <div className="text-xs text-gray-500 flex-shrink-0 text-right">{formatDate(a.created_at)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
