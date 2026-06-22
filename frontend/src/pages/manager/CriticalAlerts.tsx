import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle } from 'lucide-react'
import { getCriticalAlerts } from '../../api/dashboard'
import RiskBadge from '../../components/ui/RiskBadge'
import StatusBadge from '../../components/ui/StatusBadge'
import { formatDate } from '../../utils/risk'

export default function CriticalAlerts() {
  const [alerts, setAlerts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getCriticalAlerts().then(r => { setAlerts(r.data); setLoading(false) })
  }, [])

  return (
    <div className="p-6">
      <div className="flex items-center gap-3 mb-6">
        <AlertTriangle size={22} className="text-red-400" />
        <h1 className="text-xl font-semibold text-white">Alerte Critice și High</h1>
        <span className="text-gray-500 text-sm">({alerts.length})</span>
      </div>

      {loading ? (
        <div className="text-gray-500">Se încarcă...</div>
      ) : alerts.length === 0 ? (
        <div className="card text-center text-gray-500 py-12">
          <AlertTriangle size={32} className="mx-auto mb-3 text-gray-700" />
          Nu există alerte critice sau high active
        </div>
      ) : (
        <div className="card p-0 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-800 bg-surface-3">
                {['#', 'Titlu', 'Tip', 'Risc', 'Scor', 'Status', 'Data'].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-gray-400 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {alerts.map((a: any) => (
                <tr key={a.id} className="border-b border-gray-800/50 hover:bg-surface-3/50 transition-colors">
                  <td className="px-4 py-3 text-gray-500">#{a.id}</td>
                  <td className="px-4 py-3">
                    <span className="text-gray-200">{a.title}</span>
                  </td>
                  <td className="px-4 py-3 text-gray-400 capitalize">{a.alert_type?.replace(/_/g, ' ')}</td>
                  <td className="px-4 py-3"><RiskBadge level={a.risk_level} /></td>
                  <td className="px-4 py-3 text-gray-400 font-mono">{a.risk_score?.toFixed(0) ?? '—'}</td>
                  <td className="px-4 py-3"><StatusBadge status={a.status} /></td>
                  <td className="px-4 py-3 text-gray-500">{formatDate(a.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
