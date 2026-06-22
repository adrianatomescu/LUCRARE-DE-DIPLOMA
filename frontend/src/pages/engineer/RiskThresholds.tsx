import { useEffect, useState } from 'react'
import { Sliders, Save } from 'lucide-react'
import { getThresholds, updateThreshold } from '../../api/rules'
import type { RiskThreshold } from '../../types'

export default function RiskThresholds() {
  const [thresholds, setThresholds] = useState<RiskThreshold[]>([])
  const [saving, setSaving] = useState<string | null>(null)
  const [edits, setEdits] = useState<Record<string, { min: number; max: number }>>({})
  const [saved, setSaved] = useState<string | null>(null)

  useEffect(() => {
    getThresholds().then(r => {
      setThresholds(r.data)
      const e: Record<string, { min: number; max: number }> = {}
      r.data.forEach(t => { e[t.level] = { min: t.min_score, max: t.max_score } })
      setEdits(e)
    })
  }, [])

  const handleSave = async (level: string) => {
    setSaving(level)
    const { min, max } = edits[level]
    await updateThreshold(level, { min_score: min, max_score: max })
    setSaving(null)
    setSaved(level)
    setTimeout(() => setSaved(null), 2000)
  }

  const COLORS: Record<string, string> = { CRITICAL: 'text-red-400', HIGH: 'text-orange-400', MEDIUM: 'text-yellow-400', LOW: 'text-green-400' }

  return (
    <div className="p-6 max-w-2xl">
      <div className="flex items-center gap-3 mb-6">
        <Sliders size={22} className="text-primary-400" />
        <h1 className="text-xl font-semibold text-white">Praguri de Risc</h1>
      </div>

      <div className="card mb-4">
        <p className="text-gray-400 text-sm">
          Modificați intervalele de scor pentru fiecare nivel de risc. Scorul de risc variază între 0 și 100.
        </p>
      </div>

      <div className="space-y-4">
        {thresholds.map(t => (
          <div key={t.level} className="card">
            <div className="flex items-center justify-between mb-4">
              <span className={`text-lg font-bold ${COLORS[t.level]}`}>{t.level}</span>
              {saved === t.level && <span className="text-green-400 text-sm">✓ Salvat</span>}
            </div>
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="text-sm text-gray-400 block mb-1">Scor Minim</label>
                <input
                  type="number" min={0} max={100} className="input"
                  value={edits[t.level]?.min ?? t.min_score}
                  onChange={e => setEdits(ed => ({ ...ed, [t.level]: { ...ed[t.level], min: +e.target.value } }))}
                />
              </div>
              <div>
                <label className="text-sm text-gray-400 block mb-1">Scor Maxim</label>
                <input
                  type="number" min={0} max={100} className="input"
                  value={edits[t.level]?.max ?? t.max_score}
                  onChange={e => setEdits(ed => ({ ...ed, [t.level]: { ...ed[t.level], max: +e.target.value } }))}
                />
              </div>
            </div>
            <button
              onClick={() => handleSave(t.level)}
              disabled={saving === t.level}
              className="btn-primary flex items-center gap-2 text-sm"
            >
              <Save size={15} />
              {saving === t.level ? 'Se salvează...' : 'Salvează'}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
