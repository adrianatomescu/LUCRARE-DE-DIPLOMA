import { useCallback, useEffect, useState } from 'react'
import { Bell, ShieldAlert, AlertTriangle, CheckCircle, Landmark } from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts'
import { getDashboardStats, getTrend, getBankAccountStats, type TrendPoint, type BankAccountStats } from '../../api/dashboard'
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

export default function ManagerDashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [trend, setTrend] = useState<TrendPoint[]>([])
  const [bankStats, setBankStats] = useState<BankAccountStats | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    Promise.all([
      getDashboardStats(),
      getTrend(7).catch(() => ({ data: { days: 7, series: [] as TrendPoint[] } })),
      getBankAccountStats().catch(() => ({ data: null as BankAccountStats | null })),
    ]).then(([s, t, b]) => {
      setStats(s.data)
      setTrend(t.data.series)
      setBankStats(b.data)
      setLoading(false)
    })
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

  const trendData = trend.map(p => ({ ...p, label: p.date.slice(5) }))

  const riskBars = RISK_ORDER.map(l => stats.by_risk_level[l] || 0)
  const statusBars = [stats.by_status.NEW || 0, stats.by_status.IN_PROGRESS || 0, stats.by_status.RESOLVED || 0]
  const posture = securityPostureScore(stats.by_risk_level)
  const totalRisk = riskBars.reduce((a, b) => a + b, 0) || 1
  const totalStatus = statusBars.reduce((a, b) => a + b, 0) || 1
  const resolvedPct = Math.round(((stats.by_status.RESOLVED || 0) / totalStatus) * 100)

  return (
    <div className="p-6">
      <div className="flex items-center gap-3 mb-6">
        <h1 className="text-2xl font-bold gradient-text">Dashboard Manager</h1>
        <span className="text-gray-500 text-sm">· indicatori de securitate</span>
      </div>

      {/* Top: KPI + gauge */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-5 mb-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <MetricCard
            icon={<Bell size={18} />} iconColor="#7c3aed"
            value={stats.total_alerts} label="Total Alerte"
            chartData={riskBars} chartColor="#a78bfa"
          />
          <MetricCard
            icon={<ShieldAlert size={18} />} iconColor="#ef4444"
            value={stats.by_risk_level.CRITICAL || 0} label="Critical"
            chartData={riskBars} chartColor="#ef4444" highlightIndex={3}
          />
          <MetricCard
            icon={<AlertTriangle size={18} />} iconColor="#f97316"
            value={stats.by_risk_level.HIGH || 0} label="High"
            chartData={riskBars} chartColor="#f97316" highlightIndex={2}
          />
          <MetricCard
            icon={<CheckCircle size={18} />} iconColor="#10b981"
            value={`${resolvedPct}%`} label="Rezolvate"
            chartData={statusBars} chartColor="#10b981" highlightIndex={2}
          />
        </div>

        <div className="card flex flex-col items-center justify-center relative overflow-hidden">
          <div className="absolute -top-12 -right-10 w-48 h-48 pointer-events-none"
            style={{ background: 'radial-gradient(ellipse, rgba(236,72,153,0.16) 0%, transparent 65%)' }} />
          <div className="text-xs text-gray-500 uppercase tracking-wider mb-1 self-start relative z-10">Postură Securitate</div>
          <div className="relative z-10 w-full">
            <GaugeChart value={posture} label="Score" />
          </div>
        </div>
      </div>

      {/* Distribuții */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-5">
        <div className="card">
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Distribuție după Risc</h2>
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
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Distribuție după Status</h2>
          <div className="space-y-3">
            {Object.entries(stats.by_status).map(([status, count]) => {
              const pct = (count / totalStatus) * 100
              return (
                <div key={status} className="flex items-center gap-3">
                  <div className="w-24 flex-shrink-0"><StatusBadge status={status as any} /></div>
                  <div className="flex-1 h-2 rounded-full bg-surface-3 overflow-hidden">
                    <div className="h-full rounded-full bg-gradient-main transition-all duration-500" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-white font-bold text-sm w-8 text-right">{count}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Trend temporal + statistici conturi bancare */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-5 mb-5">
        <div className="card">
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
            Trend Alerte (ultimele 7 zile)
          </h2>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={trendData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2e3155" />
              <XAxis dataKey="label" stroke="#9ca3af" fontSize={11} />
              <YAxis stroke="#9ca3af" fontSize={11} allowDecimals={false} />
              <Tooltip contentStyle={{ background: '#1a1b2e', border: '1px solid #2e3155', borderRadius: 8, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {RISK_ORDER.map(level => (
                <Line key={level} type="monotone" dataKey={level} stroke={RISK_COLORS[level]} strokeWidth={2} dot={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <Landmark size={16} className="text-primary-400" />
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Conturi Bancare</h2>
          </div>
          {bankStats ? (
            <div className="space-y-4">
              <div>
                <div className="text-3xl font-bold text-white">{bankStats.accounts_with_alerts_last_week}</div>
                <div className="text-xs text-gray-500">conturi cu alerte în ultima săptămână</div>
              </div>
              <div>
                <div className="text-3xl font-bold text-orange-300">{bankStats.accounts_with_active_alerts}</div>
                <div className="text-xs text-gray-500">conturi cu alerte active</div>
              </div>
              <div>
                <div className="text-3xl font-bold text-gray-300">{bankStats.total_accounts}</div>
                <div className="text-xs text-gray-500">conturi în total</div>
              </div>
            </div>
          ) : (
            <div className="text-gray-500 text-sm">Indisponibil</div>
          )}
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
                <td className="px-5 py-2.5 text-gray-200">{a.title}</td>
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
