import { useState } from 'react'
import { BarChart2, Play } from 'lucide-react'
import { simulateClassification } from '../../api/rules'

const RISK_COLORS: Record<string, string> = {
  CRITICAL: 'text-red-400 border-red-800/50 bg-red-900/20',
  HIGH: 'text-orange-400 border-orange-800/50 bg-orange-900/20',
  MEDIUM: 'text-yellow-400 border-yellow-800/50 bg-yellow-900/20',
  LOW: 'text-green-400 border-green-800/50 bg-green-900/20',
}

export default function Simulator() {
  const [form, setForm] = useState({
    alert_type: 'failed_login',
    severity: 'medium',
    failed_attempts: 0,
    is_suspicious_ip: false,
    is_external_source: false,
  })
  const [result, setResult] = useState<{ risk_score: number; risk_level: string; explanation: string } | null>(null)
  const [loading, setLoading] = useState(false)

  const set = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }))

  const handleSimulate = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await simulateClassification(form)
      setResult(res.data)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-6 max-w-2xl">
      <div className="flex items-center gap-3 mb-6">
        <BarChart2 size={22} className="text-primary-400" />
        <h1 className="text-xl font-semibold text-white">Simulator Clasificare</h1>
      </div>

      <form onSubmit={handleSimulate} className="card space-y-4 mb-5">
        <p className="text-gray-400 text-sm">Introduceți caracteristicile unei alerte pentru a testa logica de clasificare a riscului.</p>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm text-gray-400 block mb-1">Tip Alertă</label>
            <select className="select" value={form.alert_type} onChange={e => set('alert_type', e.target.value)}>
              {['failed_login','malware_detection','suspicious_ip','data_exfiltration',
                'privilege_escalation','port_scan','policy_violation','system_misconfiguration'].map(t => (
                <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-sm text-gray-400 block mb-1">Severitate</label>
            <select className="select" value={form.severity} onChange={e => set('severity', e.target.value)}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>

          <div>
            <label className="text-sm text-gray-400 block mb-1">Tentative eșuate</label>
            <input
              type="number" min={0} className="input"
              value={form.failed_attempts}
              onChange={e => set('failed_attempts', +e.target.value)}
            />
          </div>
        </div>

        <div className="flex gap-6">
          <label className="flex items-center gap-2 text-sm text-gray-400 cursor-pointer">
            <input type="checkbox" checked={form.is_suspicious_ip} onChange={e => set('is_suspicious_ip', e.target.checked)} className="rounded" />
            IP Suspect
          </label>
          <label className="flex items-center gap-2 text-sm text-gray-400 cursor-pointer">
            <input type="checkbox" checked={form.is_external_source} onChange={e => set('is_external_source', e.target.checked)} className="rounded" />
            Sursă Externă
          </label>
        </div>

        <button type="submit" className="btn-primary flex items-center gap-2" disabled={loading}>
          <Play size={16} />
          {loading ? 'Se calculează...' : 'Simulate'}
        </button>
      </form>

      {result && (
        <div className={`card border ${RISK_COLORS[result.risk_level]}`}>
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Rezultat Simulare</h2>
          <div className="flex items-center gap-6 mb-4">
            <div>
              <div className="text-xs text-gray-500 mb-1">Nivel Risc</div>
              <div className={`text-2xl font-bold ${RISK_COLORS[result.risk_level].split(' ')[0]}`}>
                {result.risk_level}
              </div>
            </div>
            <div>
              <div className="text-xs text-gray-500 mb-1">Scor Risc</div>
              <div className="text-2xl font-bold text-white">
                {result.risk_score.toFixed(0)}<span className="text-gray-500 text-sm">/100</span>
              </div>
            </div>
          </div>
          <div className="bg-black/20 rounded-lg p-3">
            <div className="text-xs text-gray-500 mb-1">Explicație clasificare</div>
            <div className="text-gray-300 text-sm">{result.explanation}</div>
          </div>
        </div>
      )}
    </div>
  )
}
