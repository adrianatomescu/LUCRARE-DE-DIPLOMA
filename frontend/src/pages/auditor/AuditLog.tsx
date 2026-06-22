import { useEffect, useState } from 'react'
import { ClipboardList, Clock, Download } from 'lucide-react'
import { getAlerts } from '../../api/alerts'
import { exportAuditLog } from '../../api/audit'
import type { Alert } from '../../types'
import { formatDate } from '../../utils/risk'

export default function AuditLog() {
  const [, setAlerts] = useState<Alert[]>([])
  const [allHistory, setAllHistory] = useState<Array<{ alertId: number; alertTitle: string; action: string; performed_by: string | null; created_at: string }>>([])
  const [loading, setLoading] = useState(true)
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [exporting, setExporting] = useState(false)

  const handleExport = async () => {
    setExporting(true)
    try {
      const res = await exportAuditLog(
        start ? new Date(start).toISOString() : undefined,
        end ? new Date(end).toISOString() : undefined,
      )
      const url = window.URL.createObjectURL(new Blob([res.data]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `audit_log_${new Date().toISOString().slice(0, 10)}.csv`)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
    } finally {
      setExporting(false)
    }
  }

  useEffect(() => {
    getAlerts().then(async r => {
      const alertList = r.data
      setAlerts(alertList)

      // Collect history from all alerts that already have it loaded
      const history: typeof allHistory = []
      alertList.forEach(alert => {
        alert.history.forEach(h => {
          history.push({
            alertId: alert.id,
            alertTitle: alert.title,
            action: h.action,
            performed_by: h.performed_by,
            created_at: h.created_at,
          })
        })
      })
      // Sort newest first
      history.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      setAllHistory(history)
      setLoading(false)
    })
  }, [])

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <ClipboardList size={22} className="text-primary-400" />
          <h1 className="text-xl font-semibold text-white">Jurnal Audit</h1>
          <span className="text-gray-500 text-sm">({allHistory.length} acțiuni)</span>
        </div>
        <div className="flex items-center gap-2">
          <input type="date" className="input text-sm w-36" value={start} onChange={e => setStart(e.target.value)} title="De la" />
          <input type="date" className="input text-sm w-36" value={end} onChange={e => setEnd(e.target.value)} title="Până la" />
          <button onClick={handleExport} disabled={exporting} className="btn-primary text-sm inline-flex items-center gap-2">
            <Download size={15} />
            {exporting ? 'Se exportă...' : 'Export CSV'}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="text-gray-500">Se încarcă...</div>
      ) : allHistory.length === 0 ? (
        <div className="card text-center text-gray-500 py-12">
          <Clock size={32} className="mx-auto mb-3 text-gray-700" />
          Nu există înregistrări în jurnal
        </div>
      ) : (
        <div className="space-y-2">
          {allHistory.map((entry, i) => (
            <div key={i} className="card flex items-start gap-4 py-3 px-4">
              <div className="mt-0.5 w-2 h-2 rounded-full bg-primary-500 flex-shrink-0 mt-2" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-gray-200 text-sm">{entry.action}</span>
                  <span className="text-gray-600 text-xs">·</span>
                  <span className="text-gray-500 text-xs truncate">Alertă #{entry.alertId}: {entry.alertTitle}</span>
                </div>
                <div className="text-xs text-gray-600 mt-0.5">
                  {entry.performed_by && <span className="text-gray-500">{entry.performed_by} · </span>}
                  {formatDate(entry.created_at)}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
