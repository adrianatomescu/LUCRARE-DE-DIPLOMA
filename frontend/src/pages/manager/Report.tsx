import { useEffect, useState } from 'react'
import { ClipboardList, RefreshCw, Plus, Download, Pencil, Trash2, X } from 'lucide-react'
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts'
import { getSummaryReport } from '../../api/dashboard'
import { getReports, createReport, updateReport, deleteReport, downloadReport, getChartData, type Report as ReportItem, type ChartData } from '../../api/reports'
import RiskBadge from '../../components/ui/RiskBadge'
import StatusBadge from '../../components/ui/StatusBadge'
import { formatDate } from '../../utils/risk'
import type { RiskLevel, AlertStatus } from '../../types'

const RISK_COLORS: Record<string, string> = { CRITICAL: '#ef4444', HIGH: '#f97316', MEDIUM: '#f59e0b', LOW: '#10b981' }
const CATEGORY_COLORS: Record<string, string> = { EVENT: '#10b981', ALERT: '#f59e0b', INCIDENT: '#ef4444' }

export default function Report() {
  const [summary, setSummary] = useState<any>(null)
  const [chart, setChart] = useState<ChartData | null>(null)
  const [reports, setReports] = useState<ReportItem[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState({ title: '', content: '', start_date: '', end_date: '' })
  const [saving, setSaving] = useState(false)

  const load = () => {
    setLoading(true)
    Promise.all([getSummaryReport(), getChartData(7), getReports()]).then(([s, c, r]) => {
      setSummary(s.data)
      setChart(c.data)
      setReports(r.data)
      setLoading(false)
    })
  }
  useEffect(() => { load() }, [])

  const openCreate = () => {
    setEditingId(null)
    setForm({ title: '', content: '', start_date: '', end_date: '' })
    setShowForm(true)
  }

  const openEdit = (r: ReportItem) => {
    setEditingId(r.id)
    setForm({
      title: r.title,
      content: r.content,
      start_date: r.start_date ? r.start_date.slice(0, 10) : '',
      end_date: r.end_date ? r.end_date.slice(0, 10) : '',
    })
    setShowForm(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = {
        title: form.title,
        content: form.content,
        start_date: form.start_date ? new Date(form.start_date).toISOString() : undefined,
        end_date: form.end_date ? new Date(form.end_date).toISOString() : undefined,
      }
      if (editingId) await updateReport(editingId, payload)
      else await createReport(payload)
      setShowForm(false)
      load()
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    if (!confirm('Ștergi acest raport?')) return
    await deleteReport(id)
    load()
  }

  const handleDownload = async (r: ReportItem) => {
    const res = await downloadReport(r.id)
    const url = window.URL.createObjectURL(new Blob([res.data]))
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `raport_${r.id}.md`)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
  }

  if (loading) return <div className="p-6 text-gray-500">Se generează raportul...</div>
  if (!summary || !chart) return null

  const trendData = chart.trend.map(p => ({ ...p, label: p.date.slice(5) }))
  const categoryData = Object.entries(chart.by_event_category).map(([k, v]) => ({ category: k, count: v }))

  return (
    <div className="p-6 max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <ClipboardList size={22} className="text-primary-400" />
          <h1 className="text-xl font-semibold text-white">Rapoarte</h1>
        </div>
        <button onClick={load} className="btn-secondary flex items-center gap-2 text-sm">
          <RefreshCw size={15} /> Actualizează
        </button>
      </div>

      {/* Summary text */}
      <div className="card mb-5 border-primary-500/20">
        <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">Rezumat Executiv</h2>
        <p className="text-gray-200 leading-relaxed">{summary.summary_text}</p>
      </div>

      <div className="grid grid-cols-2 gap-5 mb-5">
        <div className="card">
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Distribuție Risc</h2>
          <div className="space-y-3">
            {Object.entries(chart.by_risk_level as Record<RiskLevel, number>).map(([level, count]) => (
              <div key={level} className="flex items-center justify-between">
                <RiskBadge level={level as RiskLevel} />
                <div className="flex items-center gap-3">
                  <div className="h-2 bg-gray-800 rounded-full w-24 overflow-hidden">
                    <div className="h-full rounded-full bg-primary-500" style={{ width: `${summary.total_alerts ? (count / summary.total_alerts) * 100 : 0}%` }} />
                  </div>
                  <span className="text-white font-bold w-6 text-right">{count}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Distribuție Status</h2>
          <div className="space-y-3">
            {Object.entries(chart.by_status as Record<AlertStatus, number>).map(([status, count]) => (
              <div key={status} className="flex items-center justify-between">
                <StatusBadge status={status as AlertStatus} />
                <div className="flex items-center gap-3">
                  <div className="h-2 bg-gray-800 rounded-full w-24 overflow-hidden">
                    <div className="h-full rounded-full bg-primary-500" style={{ width: `${summary.total_alerts ? (count / summary.total_alerts) * 100 : 0}%` }} />
                  </div>
                  <span className="text-white font-bold w-6 text-right">{count}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-5 mb-5">
        <div className="card">
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Trend Alerte (7 zile)</h2>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={trendData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2e3155" />
              <XAxis dataKey="label" stroke="#9ca3af" fontSize={11} />
              <YAxis stroke="#9ca3af" fontSize={11} allowDecimals={false} />
              <Tooltip contentStyle={{ background: '#1a1b2e', border: '1px solid #2e3155', borderRadius: 8, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const).map(level => (
                <Line key={level} type="monotone" dataKey={level} stroke={RISK_COLORS[level]} strokeWidth={2} dot={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Categorie Eveniment</h2>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={categoryData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2e3155" />
              <XAxis dataKey="category" stroke="#9ca3af" fontSize={11} />
              <YAxis stroke="#9ca3af" fontSize={11} allowDecimals={false} />
              <Tooltip contentStyle={{ background: '#1a1b2e', border: '1px solid #2e3155', borderRadius: 8, fontSize: 12 }} />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {categoryData.map((entry, i) => (
                  <Bar key={i} dataKey="count" fill={CATEGORY_COLORS[entry.category]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Rapoarte salvate */}
      <div className="card p-0 overflow-hidden">
        <div className="px-5 py-4 border-b border-line flex items-center justify-between">
          <h2 className="text-sm font-semibold text-gray-200">Rapoarte Salvate</h2>
          <button onClick={openCreate} className="btn-primary text-xs flex items-center gap-1.5 px-3 py-1.5">
            <Plus size={14} /> Raport Nou
          </button>
        </div>
        {reports.length === 0 ? (
          <div className="text-center text-gray-500 py-8">Nu există rapoarte salvate</div>
        ) : (
          <div className="divide-y divide-line-subtle">
            {reports.map(r => (
              <div key={r.id} className="px-5 py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-gray-200 font-medium truncate">{r.title}</div>
                  <div className="text-xs text-gray-500">
                    {r.created_by_username} · {formatDate(r.created_at)}
                    {r.start_date && r.end_date && ` · ${r.start_date.slice(0, 10)} → ${r.end_date.slice(0, 10)}`}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button onClick={() => handleDownload(r)} className="text-gray-500 hover:text-primary-400 transition-colors" title="Descarcă">
                    <Download size={16} />
                  </button>
                  <button onClick={() => openEdit(r)} className="text-gray-500 hover:text-primary-400 transition-colors" title="Editează">
                    <Pencil size={16} />
                  </button>
                  <button onClick={() => handleDelete(r.id)} className="text-gray-500 hover:text-red-400 transition-colors" title="Șterge">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal creare/editare */}
      {showForm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={() => setShowForm(false)}>
          <form onClick={e => e.stopPropagation()} onSubmit={handleSave} className="card w-full max-w-lg space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">{editingId ? 'Editează Raport' : 'Raport Nou'}</h2>
              <button type="button" onClick={() => setShowForm(false)} className="text-gray-500 hover:text-gray-300"><X size={18} /></button>
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Titlu</label>
              <input className="input" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-gray-500 mb-1 block">De la</label>
                <input type="date" className="input" value={form.start_date} onChange={e => setForm({ ...form, start_date: e.target.value })} />
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Până la</label>
                <input type="date" className="input" value={form.end_date} onChange={e => setForm({ ...form, end_date: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Conținut</label>
              <textarea className="input h-40 resize-none" value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} required />
            </div>
            <button type="submit" disabled={saving} className="btn-primary w-full">
              {saving ? 'Se salvează...' : 'Salvează'}
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
