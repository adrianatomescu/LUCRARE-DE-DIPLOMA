import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, ShieldAlert, AlertTriangle, Activity } from 'lucide-react'
import { getDashboardStats } from '../../api/dashboard'
import type { DashboardStats } from '../../types'
import RiskBadge from '../../components/ui/RiskBadge'
import StatusBadge from '../../components/ui/StatusBadge'
import ScoreBar from '../../components/ui/ScoreBar'
import MetricCard from '../../components/metrics/MetricCard'
import GaugeChart from '../../components/charts/GaugeChart'
import { formatDate, securityPostureScore } from '../../utils/risk'

const RISK_ORDER = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const
const RISK_COLORS: Record<string, string> = {
  CRITICAL: '#ef4444', HIGH: '#f97316', MEDIUM: '#f59e0b', LOW: '#10b981',
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      const response = await getDashboardStats()
      setStats(response.data)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    const interval = window.setInterval(load, 5_000)
    window.addEventListener('focus', load)
    window.addEventListener('coreshield:data-changed', load)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', load)
      window.removeEventListener('coreshield:data-changed', load)
    }
  }, [load])

  if (loading) return <div className="p-6 text-gray-500">Se încarcă...</div>
  if (!stats) return null

  const riskBars = RISK_ORDER.map(l => stats.by_risk_level[l] || 0)
  const unresolved = (stats.by_status.NEW || 0) + (stats.by_status.IN_PROGRESS || 0)
  const statusBars = [stats.by_status.NEW || 0, stats.by_status.IN_PROGRESS || 0, stats.by_status.RESOLVED || 0]
  const posture = securityPostureScore(stats.by_risk_level)
  const totalRisk = riskBars.reduce((a, b) => a + b, 0) || 1

  return (
    <div className="p-6">
      <div className="flex items-center gap-3 mb-6">
        <h1 className="text-2xl font-bold gradient-text">Dashboard General</h1>
        <span className="text-gray-500 text-sm">· prezentare de ansamblu</span>
      </div>

      {/* Top: metrics (4 carduri) + gauge */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-5 mb-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <MetricCard
            icon={<Bell size={18} />} iconColor="#7c3aed"
            value={stats.total_alerts} label="Total Alerte"
            chartData={riskBars} chartType="bar" chartColor="#a78bfa"
          />
          <MetricCard
            icon={<ShieldAlert size={18} />} iconColor="#ef4444"
            value={stats.by_risk_level.CRITICAL || 0} label="Critical"
            chartData={riskBars} chartType="bar" chartColor="#ef4444" highlightIndex={3}
          />
          <MetricCard
            icon={<AlertTriangle size={18} />} iconColor="#f97316"
            value={stats.by_risk_level.HIGH || 0} label="High"
            chartData={riskBars} chartType="bar" chartColor="#f97316" highlightIndex={2}
          />
          <MetricCard
            icon={<Activity size={18} />} iconColor="#38bdf8"
            value={unresolved} label="Nerezolvate"
            chartData={statusBars} chartType="bar" chartColor="#38bdf8" highlightIndex={0}
          />
        </div>

        <div className="card flex flex-col items-center justify-center relative overflow-hidden">
          <div className="absolute -top-12 -right-10 w-48 h-48 pointer-events-none"
            style={{ background: 'radial-gradient(ellipse, rgba(124,58,237,0.18) 0%, transparent 65%)' }} />
          <div className="text-xs text-gray-500 uppercase tracking-wider mb-1 self-start relative z-10">Postură Securitate</div>
          <div className="relative z-10 w-full">
            <GaugeChart value={posture} label="Score" />
          </div>
        </div>
      </div>

      {/* Distribuții */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-5">
        <div className="card">
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Distribuție Risc</h2>
          <div className="space-y-3">
            {[...RISK_ORDER].reverse().map(level => {
              const count = stats.by_risk_level[level] || 0
              const pct = (count / totalRisk) * 100
              return (
                <div key={level} className="flex items-center gap-3">
                  <div className="w-20 flex-shrink-0"><RiskBadge level={level} /></div>
                  <div className="flex-1 h-2 rounded-full bg-surface-3 overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, background: RISK_COLORS[level] }} />
                  </div>
                  <span className="text-white font-bold text-sm w-8 text-right">{count}</span>
                </div>
              )
            })}
          </div>
        </div>

        <div className="card">
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Distribuție Status</h2>
          <div className="space-y-3">
            {Object.entries(stats.by_status).map(([status, count]) => (
              <div key={status} className="flex items-center justify-between py-1">
                <StatusBadge status={status as any} />
                <span className="text-white font-bold">{count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent alerts */}
      <div className="card p-0 overflow-hidden">
        <div className="px-5 py-4 border-b border-line">
          <h2 className="text-sm font-semibold text-gray-200">Alerte Recente</h2>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-surface-3 text-gray-500">
              <th className="text-left px-5 py-2.5 font-medium text-xs uppercase tracking-wider">#</th>
              <th className="text-left px-5 py-2.5 font-medium text-xs uppercase tracking-wider">Titlu</th>
              <th className="text-left px-5 py-2.5 font-medium text-xs uppercase tracking-wider">Risc</th>
              <th className="text-left px-5 py-2.5 font-medium text-xs uppercase tracking-wider">Scor</th>
              <th className="text-left px-5 py-2.5 font-medium text-xs uppercase tracking-wider">Status</th>
              <th className="text-left px-5 py-2.5 font-medium text-xs uppercase tracking-wider">Data</th>
            </tr>
          </thead>
          <tbody>
            {stats.recent_alerts.map(a => (
              <tr key={a.id} className="border-t border-line-subtle hover:bg-surface-hover transition-colors">
                <td className="px-5 py-2.5 text-gray-500">#{a.id}</td>
                <td className="px-5 py-2.5">
                  <Link to={`/alerts/${a.id}`} className="text-gray-200 hover:text-accent-purple-l transition-colors font-medium">
                    {a.title}
                  </Link>
                </td>
                <td className="px-5 py-2.5"><RiskBadge level={a.risk_level} /></td>
                <td className="px-5 py-2.5">
                  {a.risk_score != null ? <ScoreBar value={a.risk_score} /> : <span className="text-gray-600">—</span>}
                </td>
                <td className="px-5 py-2.5"><StatusBadge status={a.status} /></td>
                <td className="px-5 py-2.5 text-gray-500">{formatDate(a.updated_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
