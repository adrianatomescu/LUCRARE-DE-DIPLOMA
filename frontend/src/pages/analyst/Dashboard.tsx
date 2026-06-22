import { useCallback, useEffect, useState } from 'react'
import { Activity, BellRing, CheckCircle2, ClipboardList } from 'lucide-react'
import {
  Bar,
  BarChart,
  Cell,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { getAnalystOverview, type AnalystOverview } from '../../api/dashboard'
import MetricCard from '../../components/metrics/MetricCard'

const RISK_ORDER = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const
const RISK_COLORS: Record<string, string> = {
  LOW: '#10b981',
  MEDIUM: '#f59e0b',
  HIGH: '#f97316',
  CRITICAL: '#ef4444',
}

export default function AnalystDashboard() {
  const [overview, setOverview] = useState<AnalystOverview | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      const response = await getAnalystOverview()
      setOverview(response.data)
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
  if (!overview) return <div className="p-6 text-red-400">Statisticile nu sunt disponibile.</div>

  const riskValues = RISK_ORDER.map(level => overview.by_risk_level[level] || 0)
  const statusValues = [overview.by_status.NEW || 0, overview.by_status.IN_PROGRESS || 0, overview.by_status.RESOLVED || 0]
  const riskData = RISK_ORDER.map(level => ({ level, count: overview.by_risk_level[level] || 0 }))
  const evolutionData = overview.series.map(point => ({ ...point, label: point.date.slice(5) }))
  const resolutionRate = overview.total_assigned
    ? Math.round((overview.resolved / overview.total_assigned) * 100)
    : 0

  return (
    <div className="p-6">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold gradient-text">Analiză SOC</h1>
        <span className="text-sm text-gray-500">· evoluția alertelor atribuite</span>
      </div>

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={<ClipboardList size={18} />}
          iconColor="#8b5cf6"
          value={overview.total_assigned}
          label="Total atribuite"
          chartData={riskValues}
        />
        <MetricCard
          icon={<Activity size={18} />}
          iconColor="#f97316"
          value={overview.active}
          label="În lucru"
          chartData={statusValues}
          highlightIndex={1}
        />
        <MetricCard
          icon={<CheckCircle2 size={18} />}
          iconColor="#10b981"
          value={`${resolutionRate}%`}
          label="Rată de rezolvare"
          chartData={statusValues}
          highlightIndex={2}
        />
        <MetricCard
          icon={<BellRing size={18} />}
          iconColor="#ef4444"
          value={overview.unseen}
          label="Alerte noi"
          chartData={statusValues}
          highlightIndex={0}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <div className="card min-w-0">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-gray-400">
            Evoluție în ultimele 7 zile
          </h2>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={evolutionData} margin={{ top: 8, right: 16, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2e3155" />
              <XAxis dataKey="label" stroke="#9ca3af" fontSize={11} />
              <YAxis stroke="#9ca3af" fontSize={11} allowDecimals={false} />
              <Tooltip contentStyle={{ background: '#1a1b2e', border: '1px solid #2e3155', borderRadius: 8 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="received" name="Primite" stroke="#ef4444" strokeWidth={2.5} />
              <Line type="monotone" dataKey="resolved" name="Rezolvate" stroke="#10b981" strokeWidth={2.5} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="card min-w-0">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-gray-400">
            Distribuție după nivelul de risc
          </h2>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={riskData} margin={{ top: 8, right: 16, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2e3155" />
              <XAxis dataKey="level" stroke="#9ca3af" fontSize={11} />
              <YAxis stroke="#9ca3af" fontSize={11} allowDecimals={false} />
              <Tooltip contentStyle={{ background: '#1a1b2e', border: '1px solid #2e3155', borderRadius: 8 }} />
              <Bar dataKey="count" name="Alerte" radius={[6, 6, 0, 0]} fill="#8b5cf6">
                {riskData.map(item => (
                  <Cell key={item.level} fill={RISK_COLORS[item.level]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
}
