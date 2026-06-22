import { useEffect, useState } from 'react'
import { Landmark, Zap, Plus, X } from 'lucide-react'
import { getBankAccounts, createBankAccount, generateAlert } from '../../api/bankAccounts'
import type { BankAccount } from '../../types'

const RISK_COLORS: Record<string, string> = {
  low: 'text-emerald-300', medium: 'text-amber-300', high: 'text-orange-300',
}

export default function BankAccounts() {
  const [accounts, setAccounts] = useState<BankAccount[]>([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({ account_number: '', owner_name: '', account_type: 'checking', risk_profile: 'low' })
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')

  const load = () => getBankAccounts().then(r => { setAccounts(r.data); setLoading(false) })
  useEffect(() => { load() }, [])

  const handleGenerate = async (id: number, owner: string) => {
    setGenerating(id)
    setMessage('')
    try {
      const res = await generateAlert(id)
      setMessage(`Alertă #${res.data.id} generată pentru ${owner}: ${res.data.risk_level} (${res.data.event_category}).`)
    } catch (e: any) {
      setMessage(e?.response?.data?.detail || 'Eroare la generarea alertei')
    } finally {
      setGenerating(null)
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreating(true)
    setError('')
    try {
      await createBankAccount(form)
      setShowCreate(false)
      setForm({ account_number: '', owner_name: '', account_type: 'checking', risk_profile: 'low' })
      load()
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Eroare la creare')
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Landmark size={22} className="text-primary-400" />
          <h1 className="text-2xl font-bold gradient-text">Conturi Bancare</h1>
          <span className="text-gray-500 text-sm">({accounts.length})</span>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn-primary flex items-center gap-2 text-sm">
          <Plus size={16} /> Cont Nou
        </button>
      </div>

      {message && (
        <div className="mb-4 rounded-lg border border-primary-500/30 bg-primary-500/10 p-3 text-sm text-primary-200">
          {message}
        </div>
      )}

      {loading ? (
        <div className="text-gray-500 text-center py-12">Se încarcă...</div>
      ) : (
        <div className="card p-0 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-surface-3 text-gray-500">
                <th className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wider">Număr Cont</th>
                <th className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wider">Proprietar</th>
                <th className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wider">Tip</th>
                <th className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wider">Profil Risc</th>
                <th className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wider">Stare</th>
                <th className="text-right px-4 py-3 font-medium text-xs uppercase tracking-wider">Acțiuni</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map(acc => (
                <tr key={acc.id} className="border-t border-line-subtle hover:bg-surface-hover transition-colors">
                  <td className="px-4 py-3 font-mono text-xs text-gray-300">{acc.account_number}</td>
                  <td className="px-4 py-3 text-gray-200">{acc.owner_name}</td>
                  <td className="px-4 py-3 text-gray-400 capitalize">{acc.account_type}</td>
                  <td className={`px-4 py-3 capitalize font-medium ${RISK_COLORS[acc.risk_profile] || 'text-gray-400'}`}>{acc.risk_profile}</td>
                  <td className="px-4 py-3">
                    <span className={acc.is_active ? 'badge-resolved' : 'badge-critical'}>
                      {acc.is_active ? 'Activ' : 'Inactiv'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleGenerate(acc.id, acc.owner_name)}
                      disabled={generating === acc.id}
                      className="btn-secondary text-xs inline-flex items-center gap-1.5"
                    >
                      <Zap size={13} />
                      {generating === acc.id ? 'Se generează...' : 'Generează alertă'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={() => setShowCreate(false)}>
          <form onClick={e => e.stopPropagation()} onSubmit={handleCreate} className="card w-full max-w-md space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">Cont Bancar Nou</h2>
              <button type="button" onClick={() => setShowCreate(false)} className="text-gray-500 hover:text-gray-300"><X size={18} /></button>
            </div>
            {error && <div className="bg-red-900/20 border border-red-800/50 rounded-lg p-2 text-red-400 text-sm">{error}</div>}
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Număr cont (IBAN)</label>
              <input className="input" value={form.account_number} onChange={e => setForm({ ...form, account_number: e.target.value })} placeholder="RO49AAAA1B31007593840000" required />
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Proprietar</label>
              <input className="input" value={form.owner_name} onChange={e => setForm({ ...form, owner_name: e.target.value })} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Tip cont</label>
                <select className="select" value={form.account_type} onChange={e => setForm({ ...form, account_type: e.target.value })}>
                  {['checking', 'savings', 'credit'].map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Profil risc</label>
                <select className="select" value={form.risk_profile} onChange={e => setForm({ ...form, risk_profile: e.target.value })}>
                  {['low', 'medium', 'high'].map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>
            <button type="submit" disabled={creating} className="btn-primary w-full">
              {creating ? 'Se creează...' : 'Creează cont'}
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
