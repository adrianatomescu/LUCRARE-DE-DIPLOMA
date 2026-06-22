import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { createAlert } from '../../api/alerts'

export default function CreateAlert() {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    title: '', description: '', alert_type: 'failed_login', severity: 'medium',
    source_ip: '', source_ip_reputation: 'unknown', failed_attempts: 0,
    affected_asset: 'workstation', hour_of_day: 12, is_internal_ip: false, previous_alerts_count: 0,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const set = (key: string, value: any) => setForm(f => ({ ...f, [key]: value }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await createAlert(form)
      navigate(`/alerts/${res.data.id}`)
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Eroare la creare')
    } finally {
      setLoading(false)
    }
  }

  const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div>
      <label className="block text-sm text-gray-400 mb-1">{label}</label>
      {children}
    </div>
  )

  return (
    <div className="p-6 max-w-2xl">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => navigate(-1)} className="text-gray-500 hover:text-gray-300">
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-xl font-semibold text-white">Alertă Nouă</h1>
      </div>

      <form onSubmit={handleSubmit} className="card space-y-4">
        <Field label="Titlu *">
          <input className="input" value={form.title} onChange={e => set('title', e.target.value)} required placeholder="Ex: Brute Force Attack" />
        </Field>
        <Field label="Descriere">
          <textarea className="input h-20 resize-none" value={form.description} onChange={e => set('description', e.target.value)} />
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Tip Alertă">
            <select className="select" value={form.alert_type} onChange={e => set('alert_type', e.target.value)}>
              {['failed_login','malware_detection','suspicious_ip','data_exfiltration','privilege_escalation','port_scan','policy_violation','system_misconfiguration'].map(t => (
                <option key={t} value={t}>{t.replace(/_/g,' ')}</option>
              ))}
            </select>
          </Field>
          <Field label="Severitate">
            <select className="select" value={form.severity} onChange={e => set('severity', e.target.value)}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </Field>
          <Field label="IP Sursă">
            <input className="input" value={form.source_ip} onChange={e => set('source_ip', e.target.value)} placeholder="192.168.1.1" />
          </Field>
          <Field label="Reputație IP">
            <select className="select" value={form.source_ip_reputation} onChange={e => set('source_ip_reputation', e.target.value)}>
              {['trusted','unknown','suspicious','malicious'].map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </Field>
          <Field label="Activ Afectat">
            <select className="select" value={form.affected_asset} onChange={e => set('affected_asset', e.target.value)}>
              {['workstation','server','database','authentication_server','cloud_service','firewall'].map(a => (
                <option key={a} value={a}>{a.replace(/_/g,' ')}</option>
              ))}
            </select>
          </Field>
          <Field label="Ora detectării (0-23)">
            <input className="input" type="number" min={0} max={23} value={form.hour_of_day} onChange={e => set('hour_of_day', +e.target.value)} />
          </Field>
          <Field label="Tentative eșuate">
            <input className="input" type="number" min={0} value={form.failed_attempts} onChange={e => set('failed_attempts', +e.target.value)} />
          </Field>
          <Field label="Alerte anterioare">
            <input className="input" type="number" min={0} value={form.previous_alerts_count} onChange={e => set('previous_alerts_count', +e.target.value)} />
          </Field>
        </div>

        <label className="flex items-center gap-2 text-sm text-gray-400 cursor-pointer">
          <input type="checkbox" checked={form.is_internal_ip} onChange={e => set('is_internal_ip', e.target.checked)} className="rounded" />
          IP Intern
        </label>

        {error && <p className="text-red-400 text-sm">{error}</p>}

        <div className="flex gap-3 pt-2">
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Se creează...' : 'Creează Alertă'}
          </button>
          <button type="button" onClick={() => navigate(-1)} className="btn-secondary">Anulare</button>
        </div>
      </form>
    </div>
  )
}
