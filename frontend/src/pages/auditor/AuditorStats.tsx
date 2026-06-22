import { useEffect, useState } from 'react'
import { BarChart3, CheckCircle, Clock } from 'lucide-react'
import { getAuditStats, type AuditStats } from '../../api/audit'

const CATEGORY_COLORS: Record<string, string> = {
  EVENT: '#10b981', ALERT: '#f59e0b', INCIDENT: '#ef4444',
}

export default function AuditorStats() {
  const [stats, setStats] = useState<AuditStats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getAuditStats().then(r => { setStats(r.data); setLoading(false) }).catch(() => setLoading(false))
  }, [])

  if (loading) return <div className="p-6 text-gray-500">Se încarcă...</div>
  if (!stats) return <div className="p-6 text-gray-500">Statistici indisponibile</div>

  const totalCat = Object.values(stats.by_event_category).reduce((a, b) => a + b, 0) || 1

  return (
    <div className="p-6 max-w-4xl">
      <div className="flex items-center gap-3 mb-6">
        <BarChart3 size={22} className="text-primary-400" />
        <h1 className="text-2xl font-bold gradient-text">Statistici Audit</h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
        <div className="card flex items-center gap-4">
          <CheckCircle size={30} className="text-emerald-400" />
          <div>
            <div className="text-3xl font-bold text-white">{stats.resolved_last_month}</div>
            <div className="text-xs text-gray-500">alerte rezolvate în ultima lună</div>
          </div>
        </div>
        <div className="card flex items-center gap-4">
          <Clock size={30} className="text-primary-400" />
          <div>
            <div className="text-3xl font-bold text-white">{stats.avg_resolution_hours}h</div>
            <div className="text-xs text-gray-500">timp mediu de rezolvare</div>
          </div>
        </div>
      </div>

      <div className="card">
        <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
          Distribuție pe Categorie de Eveniment
        </h2>
        <div className="space-y-3">
          {['EVENT', 'ALERT', 'INCIDENT'].map(cat => {
            const count = stats.by_event_category[cat] || 0
            const pct = (count / totalCat) * 100
            return (
              <div key={cat} className="flex items-center gap-3">
                <div className="w-24 flex-shrink-0 text-sm text-gray-300">{cat}</div>
                <div className="flex-1 h-2 rounded-full bg-surface-3 overflow-hidden">
                  <div className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${pct}%`, background: CATEGORY_COLORS[cat] }} />
                </div>
                <span className="text-white font-bold text-sm w-8 text-right">{count}</span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
