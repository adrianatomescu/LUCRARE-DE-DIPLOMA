import { useEffect, useState } from 'react'
import { Bell } from 'lucide-react'
import { getNotifications } from '../../api/notifications'
import type { Notification, NotificationStatus } from '../../types'
import { formatDate } from '../../utils/risk'

const STATUS_BADGE: Record<NotificationStatus, string> = {
  SENT: 'badge-resolved',
  PENDING: 'badge-new',
  FAILED: 'badge-critical',
}

export default function AuditorNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getNotifications().then(r => { setNotifications(r.data); setLoading(false) })
  }, [])

  return (
    <div className="p-6">
      <div className="flex items-center gap-3 mb-6">
        <Bell size={22} className="text-primary-400" />
        <h1 className="text-2xl font-bold gradient-text">Notificări Trimise</h1>
        <span className="text-gray-500 text-sm">({notifications.length})</span>
      </div>

      <p className="text-gray-500 text-sm mb-5">
        Trasabilitatea completă a notificărilor trimise clienților (read-only).
      </p>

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
              </tr>
            </thead>
            <tbody>
              {notifications.length === 0 && (
                <tr><td colSpan={5} className="text-center text-gray-500 py-8">Nu există notificări</td></tr>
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
