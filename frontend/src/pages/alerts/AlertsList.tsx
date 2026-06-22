import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Filter, Plus, Radio, Inbox, History } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { getAlerts, simulateIncomingAlert, type AlertFilters } from '../../api/alerts'
import type { Alert } from '../../types'
import RiskBadge from '../../components/ui/RiskBadge'
import StatusBadge from '../../components/ui/StatusBadge'
import ScoreBar from '../../components/ui/ScoreBar'
import PriorityBadge from '../../components/ui/PriorityBadge'
import EventCategoryBadge from '../../components/ui/IncidentBadge'
import { formatDate } from '../../utils/risk'

const FIRST_LIVE_ALERT_DELAY_MS = 2_000
const LIVE_INTERVAL_MS = 20_000

interface Props {
  canWrite?: boolean
  readOnly?: boolean
  mine?: boolean
  title?: string
  advancedFilters?: boolean
  liveSimulation?: boolean
  historyOnly?: boolean
}

export default function AlertsList({
  canWrite = false,
  readOnly = false,
  mine = false,
  title = 'Alerte de Securitate',
  advancedFilters = false,
  liveSimulation = false,
  historyOnly = false,
}: Props) {
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [loading, setLoading] = useState(true)
  const [filterRisk, setFilterRisk] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterCategory, setFilterCategory] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [newAlertBanner, setNewAlertBanner] = useState<string | null>(null)
  const [queueView, setQueueView] = useState<'active' | 'history'>('active')
  const reduceMotion = useReducedMotion()
  const showingHistory = historyOnly || (mine && queueView === 'history')

  const load = async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const params: AlertFilters = {
        risk_level: filterRisk || undefined,
        status: filterStatus || undefined,
        mine: mine || undefined,
        resolved: mine || historyOnly ? showingHistory : undefined,
      }
      if (advancedFilters) {
        params.event_category = filterCategory || undefined
        params.start = start ? new Date(start).toISOString() : undefined
        params.end = end ? new Date(end).toISOString() : undefined
      }
      const res = await getAlerts(params)
      setAlerts(res.data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [filterRisk, filterStatus, filterCategory, start, end, mine, queueView, historyOnly])

  useEffect(() => {
    const refresh = () => load(true)
    const interval = window.setInterval(refresh, 5_000)
    window.addEventListener('focus', refresh)
    window.addEventListener('coreshield:data-changed', refresh)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('coreshield:data-changed', refresh)
    }
  }, [filterRisk, filterStatus, filterCategory, start, end, mine, queueView, historyOnly])

  // Simulare „live monitoring": la interval fix, primește o alertă nouă
  // generată random și atribuită automat analistului logat.
  useEffect(() => {
    if (!liveSimulation) return
    const receiveAlert = async () => {
      try {
        const res = await simulateIncomingAlert()
        setNewAlertBanner(`Alertă nouă: ${res.data.title} (${res.data.risk_level})`)
        window.dispatchEvent(new Event('alerts:unseen-changed'))
        if (queueView === 'active') load(true)
        setTimeout(() => setNewAlertBanner(null), 6000)
      } catch {
        // tăcut — nu blocăm UI-ul dacă simularea eșuează ocazional
      }
    }
    const firstAlert = window.setTimeout(receiveAlert, FIRST_LIVE_ALERT_DELAY_MS)
    const interval = window.setInterval(receiveAlert, LIVE_INTERVAL_MS)
    return () => {
      window.clearTimeout(firstAlert)
      window.clearInterval(interval)
    }
  }, [liveSimulation, queueView])

  const detailPath = (id: number) => (readOnly ? `/auditor/alerts/${id}` : `/alerts/${id}`)

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold gradient-text">{title}</h1>
          <span className="text-gray-500 text-sm">({alerts.length})</span>
          {liveSimulation && (
            <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400">
              <Radio size={12} className="animate-pulse" /> Monitorizare live activă
            </span>
          )}
        </div>
        <div className="flex gap-3">
          {canWrite && (
            <Link to="/alerts/create" className="btn-primary flex items-center gap-2 text-sm">
              <Plus size={16} /> Alertă Nouă
            </Link>
          )}
        </div>
      </div>

      {mine && !historyOnly && (
        <div className="relative mb-5 inline-flex rounded-lg border border-line bg-surface-2 p-1">
          <button
            onClick={() => { setQueueView('active'); setFilterStatus('') }}
            className={`relative flex items-center gap-2 rounded-md px-4 py-2 text-sm transition-colors ${
              queueView === 'active' ? 'text-white' : 'text-gray-400 hover:text-white'
            }`}
          >
            {queueView === 'active' && (
              <motion.span
                layoutId="alert-queue-tab"
                className="absolute inset-0 rounded-md border border-primary-500/30 bg-primary-500/20"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            )}
            <Inbox size={16} className="relative z-10" />
            <span className="relative z-10">Alerte active</span>
          </button>
          <button
            onClick={() => { setQueueView('history'); setFilterStatus('') }}
            className={`relative flex items-center gap-2 rounded-md px-4 py-2 text-sm transition-colors ${
              queueView === 'history' ? 'text-white' : 'text-gray-400 hover:text-white'
            }`}
          >
            {queueView === 'history' && (
              <motion.span
                layoutId="alert-queue-tab"
                className="absolute inset-0 rounded-md border border-primary-500/30 bg-primary-500/20"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            )}
            <History size={16} className="relative z-10" />
            <span className="relative z-10">Istoric rezolvări</span>
          </button>
        </div>
      )}

      <AnimatePresence>
        {newAlertBanner && (
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -6, scale: 0.98 }}
            className="mb-5 flex items-center gap-3 rounded-lg border border-primary-500/40 bg-primary-500/10 p-3 text-sm text-primary-200"
          >
            <Radio size={16} className="flex-shrink-0 animate-pulse" />
            {newAlertBanner}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filters */}
      <div className="flex gap-3 mb-5 flex-wrap">
        <div className="flex items-center gap-2">
          <Filter size={15} className="text-gray-500" />
          <select className="select text-sm w-40" value={filterRisk} onChange={e => setFilterRisk(e.target.value)}>
            <option value="">Toate riscurile</option>
            {['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map(r => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </div>
        {!mine && !historyOnly && (
          <select className="select text-sm w-40" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
            <option value="">Toate statusurile</option>
            {['NEW', 'IN_PROGRESS', 'RESOLVED'].map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        )}
        {advancedFilters && (
          <>
            <select className="select text-sm w-40" value={filterCategory} onChange={e => setFilterCategory(e.target.value)}>
              <option value="">Toate categoriile</option>
              {['EVENT', 'ALERT', 'INCIDENT'].map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input type="date" className="input text-sm w-40" value={start} onChange={e => setStart(e.target.value)} title="De la" />
            <input type="date" className="input text-sm w-40" value={end} onChange={e => setEnd(e.target.value)} title="Până la" />
          </>
        )}
      </div>

      {loading ? (
        <div className="text-gray-500 text-center py-12">Se încarcă...</div>
      ) : (
        <div className="card p-0 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-surface-3 text-gray-500">
                <th className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wider">#ID</th>
                <th className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wider">Titlu</th>
                <th className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wider">Tip</th>
                <th className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wider">Categorie</th>
                <th className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wider">Risc</th>
                <th className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wider">Scor</th>
                <th className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wider">Status</th>
                {showingHistory && (
                  <th className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wider">Rezoluție</th>
                )}
                <th className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wider">Data</th>
              </tr>
            </thead>
            <tbody>
              {alerts.length === 0 && (
                <tr><td colSpan={showingHistory ? 9 : 8} className="text-center text-gray-500 py-8">
                  {showingHistory
                    ? 'Nu ai încă alerte rezolvate'
                    : mine ? 'Nu ai alerte active atribuite' : 'Nu există alerte'}
                </td></tr>
              )}
              <AnimatePresence initial={false}>
              {alerts.map((alert, index) => (
                <motion.tr
                  layout
                  key={`${showingHistory ? 'history' : 'active'}-${alert.id}`}
                  initial={reduceMotion ? false : { opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, x: 12 }}
                  transition={{ duration: 0.2, delay: Math.min(index * 0.025, 0.15) }}
                  className={`border-t transition-colors ${
                    mine && !alert.seen_by_analyst && alert.status !== 'RESOLVED'
                      ? 'border-red-500/40 bg-red-500/15 hover:bg-red-500/20'
                      : 'border-line-subtle hover:bg-surface-hover'
                  }`}
                >
                  <td className="px-4 py-3 text-gray-500">#{alert.id}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link
                        to={detailPath(alert.id)}
                        className="text-gray-100 hover:text-accent-purple-l font-medium transition-colors"
                      >
                        {alert.title}
                      </Link>
                      {alert.is_priority && <PriorityBadge />}
                      {mine && !alert.seen_by_analyst && alert.status !== 'RESOLVED' && (
                        <span className="rounded border border-red-400/60 bg-red-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-red-300">
                          Nouă
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-400 capitalize">{alert.alert_type.replace(/_/g, ' ')}</td>
                  <td className="px-4 py-3">
                    {alert.event_category === 'INCIDENT'
                      ? <EventCategoryBadge category={alert.event_category} />
                      : <span className="text-gray-500 text-xs">{alert.event_category || 'ALERT'}</span>}
                  </td>
                  <td className="px-4 py-3"><RiskBadge level={alert.risk_level} /></td>
                  <td className="px-4 py-3">
                    {alert.risk_score != null ? <ScoreBar value={alert.risk_score} /> : <span className="text-gray-600">—</span>}
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={alert.status} /></td>
                  {showingHistory && (
                    <td className="max-w-56 px-4 py-3">
                      <div className="text-xs font-medium text-emerald-300">
                        {alert.resolution_category?.replace(/_/g, ' ') || 'Rezolvată'}
                      </div>
                      {alert.resolution_notes && (
                        <div className="mt-1 truncate text-xs text-gray-500" title={alert.resolution_notes}>
                          {alert.resolution_notes}
                        </div>
                      )}
                    </td>
                  )}
                  <td className="px-4 py-3 text-gray-500">
                    {formatDate(showingHistory ? alert.updated_at : alert.created_at)}
                  </td>
                </motion.tr>
              ))}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
