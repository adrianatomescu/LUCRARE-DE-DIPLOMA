import { useEffect, useState } from 'react'
import { Bell, RefreshCw } from 'lucide-react'
import { getNotifications, resendNotification } from '../../api/notifications'
import type { Notification, NotificationStatus } from '../../types'
import { formatDate } from '../../utils/risk'

const STATUS_BADGE: Record<NotificationStatus, string> = {
  SENT: 'badge-resolved',
  PENDING: 'badge-new',
  FAILED: 'badge-critical',
}

export default function Notifications() {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('')
  const [resending, setResending] = useState<number | null>(null)

  const load = () => {
    setLoading(true)
    getNotifications(filter || undefined).then(r => { setNotifications(r.data); setLoading(false) })
  }
  useEffect(() => { load() }, [filter])

  const handleResend = async (id: number) => {
    setResending(id)
    try {
      await resendNotification(id)
      load()
    } finally {
      setResending(null)
    }
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Bell size={22} className="text-primary-400" />
          <h1 className="text-2xl font-bold gradient-text">Panou Notificări</h1>
          <span className="text-gray-500 text-sm">({notifications.length})</span>
        </div>
        <select className="select text-sm w-44" value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="">Toate statusurile</option>
          {['PENDING', 'SENT', 'FAILED'].map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="text-gray-500 text-center py-12">Se încarcă...</div>
      ) : (
        <div className="card p-0 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-surface-3 text-gray-500">
                <th className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wider">Cont Bancar</th>
                <th className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wider">Alertă</th>
                <th className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wider">Mesaj</th>
                <th className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wider">Status</th>
                <th className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wider">Trimis</th>
                <th className="text-right px-4 py-3 font-medium text-xs uppercase tracking-wider">Acțiuni</th>
              </tr>
            </thead>
            <tbody>
              {notifications.length === 0 && (
                <tr><td colSpan={6} className="text-center text-gray-500 py-8">Nu există notificări</td></tr>
              )}
              {notifications.map(n => (
                <tr key={n.id} className="border-t border-line-subtle hover:bg-surface-hover transition-colors">
                  <td className="px-4 py-3">
                    <div className="font-mono text-xs text-gray-300">{n.account_number || '—'}</div>
                    <div className="text-gray-500 text-xs">{n.owner_name || ''}</div>
                  </td>
                  <td className="px-4 py-3 text-gray-500">#{n.alert_id}</td>
                  <td className="px-4 py-3 text-gray-300 max-w-md truncate">{n.message}</td>
                  <td className="px-4 py-3"><span className={STATUS_BADGE[n.status]}>{n.status}</span></td>
                  <td className="px-4 py-3 text-gray-500">{n.sent_at ? formatDate(n.sent_at) : '—'}</td>
                  <td className="px-4 py-3 text-right">
                    {n.status === 'FAILED' && (
                      <button
                        onClick={() => handleResend(n.id)}
                        disabled={resending === n.id}
                        className="btn-secondary text-xs inline-flex items-center gap-1.5"
                      >
                        <RefreshCw size={13} />
                        {resending === n.id ? '...' : 'Retrimite'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
