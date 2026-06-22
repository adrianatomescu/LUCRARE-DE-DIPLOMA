import { useEffect, useState } from 'react'
import { Settings, ToggleLeft, ToggleRight, BarChart3, Pencil, Check, X } from 'lucide-react'
import { getRules, toggleRule, updateRule, getRuleStats, type RuleStat } from '../../api/rules'
import type { ClassificationRule } from '../../types'

export default function Rules() {
  const [rules, setRules] = useState<ClassificationRule[]>([])
  const [stats, setStats] = useState<Record<number, number>>({})
  const [loading, setLoading] = useState(true)
  const [toggling, setToggling] = useState<number | null>(null)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editDescription, setEditDescription] = useState('')
  const [editImpact, setEditImpact] = useState('')
  const [saving, setSaving] = useState(false)

  const load = () => {
    Promise.all([getRules(), getRuleStats().catch(() => ({ data: [] as RuleStat[] }))]).then(([r, s]) => {
      setRules(r.data)
      const map: Record<number, number> = {}
      s.data.forEach(st => { map[st.id] = st.affected_alerts })
      setStats(map)
      setLoading(false)
    })
  }
  useEffect(() => { load() }, [])

  const handleToggle = async (id: number) => {
    setToggling(id)
    await toggleRule(id)
    load()
    setToggling(null)
  }

  const startEdit = (rule: ClassificationRule) => {
    setEditingId(rule.id)
    setEditDescription(rule.description || '')
    setEditImpact(String(rule.impact_score))
  }

  const cancelEdit = () => setEditingId(null)

  const handleSave = async (id: number) => {
    setSaving(true)
    try {
      await updateRule(id, { description: editDescription, impact_score: parseFloat(editImpact) || 0 })
      setEditingId(null)
      load()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="p-6 max-w-3xl">
      <div className="flex items-center gap-3 mb-6">
        <Settings size={22} className="text-primary-400" />
        <h1 className="text-xl font-semibold text-white">Reguli de Clasificare</h1>
      </div>

      {loading ? (
        <div className="text-gray-500">Se încarcă...</div>
      ) : (
        <div className="space-y-3">
          {rules.map(rule => (
            <div key={rule.id} className="card flex items-start justify-between gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className={`text-sm font-medium ${rule.is_active ? 'text-gray-100' : 'text-gray-500'}`}>
                    {rule.name}
                  </span>
                  <span className={`text-xs px-2 py-0.5 rounded ${rule.is_active ? 'bg-green-900/30 text-green-400' : 'bg-gray-800 text-gray-500'}`}>
                    {rule.is_active ? 'Activ' : 'Inactiv'}
                  </span>
                </div>

                {editingId === rule.id ? (
                  <div className="space-y-2 mt-2">
                    <textarea
                      className="input text-sm h-20 resize-none"
                      value={editDescription}
                      onChange={e => setEditDescription(e.target.value)}
                      placeholder="Descriere regulă..."
                    />
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-gray-500">Impact (puncte):</label>
                      <input
                        type="number"
                        step="0.1"
                        className="input text-sm w-24"
                        value={editImpact}
                        onChange={e => setEditImpact(e.target.value)}
                      />
                      <button onClick={() => handleSave(rule.id)} disabled={saving} className="btn-primary text-xs flex items-center gap-1 px-3 py-1.5">
                        <Check size={13} /> Salvează
                      </button>
                      <button onClick={cancelEdit} className="btn-secondary text-xs flex items-center gap-1 px-3 py-1.5">
                        <X size={13} /> Anulează
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {rule.description && (
                      <p className="text-xs text-gray-500">{rule.description}</p>
                    )}
                    <div className="flex items-center gap-3 mt-1">
                      <div className="text-xs text-gray-600">
                        Impact: {rule.impact_score > 0 ? '+' : ''}{rule.impact_score} puncte
                      </div>
                      <div className="text-xs text-primary-300 flex items-center gap-1">
                        <BarChart3 size={12} />
                        {stats[rule.id] ?? 0} alerte influențate
                      </div>
                    </div>
                  </>
                )}
              </div>
              <div className="flex items-center gap-3 flex-shrink-0">
                {editingId !== rule.id && (
                  <button onClick={() => startEdit(rule)} className="text-gray-500 hover:text-primary-400 transition-colors" title="Editează">
                    <Pencil size={16} />
                  </button>
                )}
                <button
                  onClick={() => handleToggle(rule.id)}
                  disabled={toggling === rule.id}
                  className={`transition-colors ${rule.is_active ? 'text-green-400 hover:text-red-400' : 'text-gray-600 hover:text-green-400'}`}
                >
                  {rule.is_active ? <ToggleRight size={28} /> : <ToggleLeft size={28} />}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
