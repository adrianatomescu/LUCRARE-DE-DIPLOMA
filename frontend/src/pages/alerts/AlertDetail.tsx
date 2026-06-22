import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Cpu, ShieldOff, Lock, Landmark, Clock, Search, ClipboardCheck, CheckCircle2, Ban, ServerOff, KeyRound, Loader2, ShieldCheck, Wrench, Settings2 } from 'lucide-react'
import { getAlert, updateAlert, classifyAlert, investigateAlert, executeResolutionAction, resolveAlertWorkflow } from '../../api/alerts'
import type { Alert, ResolutionAction, ResolutionCategory } from '../../types'
import RiskBadge from '../../components/ui/RiskBadge'
import StatusBadge from '../../components/ui/StatusBadge'
import PriorityBadge from '../../components/ui/PriorityBadge'
import EventCategoryBadge from '../../components/ui/IncidentBadge'
import { formatDate, actionLabel } from '../../utils/risk'

const resolutionCategoryLabel: Record<ResolutionCategory, string> = {
  FALSE_POSITIVE: 'Fals pozitiv',
  TRUE_POSITIVE_RESOLVED: 'Pozitiv real — rezolvat',
  ESCALATED: 'Escaladat',
}

const resolutionActions: Array<{
  value: ResolutionAction
  label: string
  description: string
  resultText: string
  icon: typeof Ban
}> = [
  {
    value: 'BLOCK_SOURCE_IP',
    label: 'Blochează IP-ul sursă',
    description: 'Aplică o regulă simulată de blocare și o adaugă în audit trail.',
    resultText: 'IP sursă blocat:',
    icon: Ban,
  },
  {
    value: 'ISOLATE_AFFECTED_ASSET',
    label: 'Izolează activul afectat',
    description: 'Simulează izolarea stației sau serverului din rețea.',
    resultText: 'Activ izolat:',
    icon: ServerOff,
  },
  {
    value: 'RESET_CREDENTIALS',
    label: 'Resetează credențialele',
    description: 'Invalidează sesiunile și pornește resetarea obligatorie.',
    resultText: 'Credențiale invalidate',
    icon: KeyRound,
  },
]

const technicalResolutionActions: typeof resolutionActions = [
  {
    value: 'APPLY_FIREWALL_RULE',
    label: 'Aplică regulă firewall',
    description: 'Simulează publicarea unei reguli pentru traficul asociat alertei.',
    resultText: 'Regulă firewall aplicată',
    icon: ShieldCheck,
  },
  {
    value: 'PATCH_AFFECTED_ASSET',
    label: 'Aplică patch de securitate',
    description: 'Înregistrează remedierea vulnerabilității pe activul afectat.',
    resultText: 'Patch de securitate aplicat',
    icon: Wrench,
  },
  {
    value: 'HARDEN_CONFIGURATION',
    label: 'Aplică hardening',
    description: 'Simulează întărirea configurației și eliminarea setărilor nesigure.',
    resultText: 'Configurare securizată',
    icon: Settings2,
  },
]

interface Props { readOnly?: boolean; technical?: boolean; workflow?: boolean }

export default function AlertDetail({ readOnly = false, technical = false, workflow = false }: Props) {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [alert, setAlert] = useState<Alert | null>(null)
  const [loading, setLoading] = useState(true)
  const [classifying, setClassifying] = useState(false)
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const [investigationNotes, setInvestigationNotes] = useState('')
  const [investigating, setInvestigating] = useState(false)
  const [actionTaken, setActionTaken] = useState('')
  const [resolutionCategory, setResolutionCategory] = useState<ResolutionCategory>('TRUE_POSITIVE_RESOLVED')
  const [resolutionNotes, setResolutionNotes] = useState('')
  const [resolving, setResolving] = useState(false)
  const [executingAction, setExecutingAction] = useState<ResolutionAction | null>(null)
  const [workflowError, setWorkflowError] = useState('')
  const availableResolutionActions = technical
    ? [...resolutionActions, ...technicalResolutionActions]
    : resolutionActions

  const load = async () => {
    setLoading(true)
    try {
      const res = await getAlert(Number(id))
      setAlert(res.data)
      setNotes(res.data.notes || '')
      setInvestigationNotes(res.data.investigation_notes || '')
      setActionTaken(res.data.action_taken || '')
      setResolutionCategory(res.data.resolution_category || 'TRUE_POSITIVE_RESOLVED')
      setResolutionNotes(res.data.resolution_notes || '')
      window.dispatchEvent(new Event('alerts:unseen-changed'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [id])

  const handleClassify = async () => {
    setClassifying(true)
    setError('')
    try {
      const res = await classifyAlert(Number(id))
      setAlert(res.data)
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Eroare clasificare')
    } finally {
      setClassifying(false)
    }
  }

  const handleStatusChange = async (status: string) => {
    setSaving(true)
    const res = await updateAlert(Number(id), { status })
    setAlert(res.data)
    setSaving(false)
  }

  const handleSaveNotes = async () => {
    setSaving(true)
    const res = await updateAlert(Number(id), { notes })
    setAlert(res.data)
    setSaving(false)
  }

  const handleInvestigate = async () => {
    if (!investigationNotes.trim()) return
    setInvestigating(true)
    setWorkflowError('')
    try {
      const res = await investigateAlert(Number(id), investigationNotes)
      setAlert(res.data)
      window.dispatchEvent(new Event('alerts:unseen-changed'))
    } catch (e: any) {
      setWorkflowError(e?.response?.data?.detail || 'Eroare la salvarea investigării')
    } finally {
      setInvestigating(false)
    }
  }

  const handleResolveWorkflow = async () => {
    if (!actionTaken.trim() || !resolutionNotes.trim()) return
    setResolving(true)
    setWorkflowError('')
    try {
      const res = await resolveAlertWorkflow(Number(id), {
        action_taken: actionTaken,
        resolution_category: resolutionCategory,
        resolution_notes: resolutionNotes,
      })
      setAlert(res.data)
      window.dispatchEvent(new Event('alerts:unseen-changed'))
      navigate(technical ? '/engineer/assigned-alerts' : '/alerts', { replace: true })
    } catch (e: any) {
      setWorkflowError(e?.response?.data?.detail || 'Eroare la rezolvarea alertei')
    } finally {
      setResolving(false)
    }
  }

  const handleExecuteAction = async (action: ResolutionAction) => {
    setExecutingAction(action)
    setWorkflowError('')
    try {
      const res = await executeResolutionAction(Number(id), action)
      setAlert(res.data)
      setActionTaken(res.data.action_taken || '')
    } catch (e: any) {
      setWorkflowError(e?.response?.data?.detail || 'Acțiunea nu a putut fi executată')
    } finally {
      setExecutingAction(null)
    }
  }

  if (loading) return <div className="p-6 text-gray-500">Se încarcă...</div>
  if (!alert) return <div className="p-6 text-gray-500">Alerta nu a fost găsită</div>

  return (
    <div className="p-6 max-w-4xl">
      <div className="flex items-center gap-3 mb-6 flex-wrap">
        <button onClick={() => navigate(-1)} className="text-gray-500 hover:text-gray-300 transition-colors">
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-xl font-semibold text-white truncate">{alert.title}</h1>
        {alert.is_priority && <PriorityBadge />}
        <EventCategoryBadge category={alert.event_category} />
      </div>

      {/* Banner acțiune automată simulată */}
      {(alert.automated_action === 'SIMULATED_IP_BLOCK' || alert.automated_action === 'SIMULATED_CONTAINMENT') && (
        <div className="mb-5 flex items-center gap-3 rounded-lg border border-orange-500/40 bg-orange-500/10 p-3 text-sm">
          {alert.automated_action === 'SIMULATED_IP_BLOCK'
            ? <ShieldOff size={18} className="text-orange-300 flex-shrink-0" />
            : <Lock size={18} className="text-orange-300 flex-shrink-0" />}
          <span className="text-orange-200">
            {alert.automated_action === 'SIMULATED_IP_BLOCK'
              ? `Acțiune automată executată: IP-ul ${alert.source_ip || 'sursă'} a fost blocat (simulat).`
              : 'Acțiune automată executată: containment simulat aplicat asupra activului afectat.'}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Main info */}
        <div className="lg:col-span-2 space-y-5">
          <div className={`card space-y-4 ${technical ? 'border-primary-500/30' : ''}`}>
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">
              {technical ? 'Detalii Tehnice Alertă' : 'Detalii Alertă'}
            </h2>
            {alert.description && <p className="text-gray-300">{alert.description}</p>}
            {technical && (
              <div className="grid grid-cols-3 gap-3 text-sm bg-surface-3 rounded-lg p-3">
                {[
                  ['Activ afectat', alert.affected_asset.replace(/_/g, ' ')],
                  ['IP Sursă', alert.source_ip || '—'],
                  ['Tip alertă', alert.alert_type.replace(/_/g, ' ')],
                ].map(([label, value]) => (
                  <div key={label}>
                    <div className="text-gray-500 text-xs mb-0.5">{label}</div>
                    <div className="text-primary-300 font-semibold capitalize">{value}</div>
                  </div>
                ))}
              </div>
            )}
            <div className="grid grid-cols-2 gap-4 text-sm">
              {[
                ['Tip alertă', alert.alert_type.replace(/_/g, ' ')],
                ['Severitate', alert.severity],
                ['IP Sursă', alert.source_ip || '—'],
                ['Reputație IP', alert.source_ip_reputation],
                ['Activ afectat', alert.affected_asset.replace(/_/g, ' ')],
                ['IP Intern', alert.is_internal_ip ? 'Da' : 'Nu'],
                ['Tentative eșuate', String(alert.failed_attempts)],
                ['Alerte anterioare', String(alert.previous_alerts_count)],
                ['Ora detectării', `${alert.hour_of_day}:00`],
              ].map(([label, value]) => (
                <div key={label}>
                  <div className="text-gray-500 text-xs mb-0.5">{label}</div>
                  <div className="text-gray-200 capitalize">{value}</div>
                </div>
              ))}
            </div>
          </div>

          {/* ML Result */}
          {alert.risk_level ? (
            <div className="card space-y-4 border-primary-500/20">
              <div className="flex items-center gap-2">
                <Cpu size={16} className="text-primary-400" />
                <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Clasificare ML</h2>
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-gray-500 text-xs mb-1">Nivel Risc</div>
                  <RiskBadge level={alert.risk_level} />
                </div>
                <div>
                  <div className="text-gray-500 text-xs mb-1">Scor Risc</div>
                  <span className="text-2xl font-bold text-white">{alert.risk_score?.toFixed(0)}</span>
                  <span className="text-gray-500 text-sm">/100</span>
                </div>
                <div>
                  <div className="text-gray-500 text-xs mb-1">Rol Atribuit</div>
                  <div className="text-gray-200">{alert.assigned_role?.replace(/_/g, ' ') || '—'}</div>
                </div>
                <div>
                  <div className="text-gray-500 text-xs mb-1">Acțiune Automată</div>
                  <div className="text-gray-200">{alert.automated_action ? actionLabel[alert.automated_action] : '—'}</div>
                </div>
              </div>
              {alert.recommended_action && (
                <div className="bg-primary-500/5 border border-primary-500/20 rounded-lg p-3">
                  <div className="text-xs text-gray-500 mb-1">Recomandare</div>
                  <div className="text-gray-200 text-sm">{alert.recommended_action}</div>
                </div>
              )}
            </div>
          ) : !readOnly ? (
            <div className="card flex items-center justify-between">
              <div>
                <div className="text-gray-200 font-medium">Clasificare ML</div>
                <div className="text-gray-500 text-sm">Alerta nu a fost clasificată încă</div>
              </div>
              <button onClick={handleClassify} disabled={classifying} className="btn-primary flex items-center gap-2">
                <Cpu size={16} />
                {classifying ? 'Se clasifică...' : 'Classify Alert'}
              </button>
            </div>
          ) : null}

          {error && <div className="bg-red-900/20 border border-red-800/50 rounded-lg p-3 text-red-400 text-sm">{error}</div>}

          {/* Workflow SOC pe etape: Investigare -> Acțiune -> Rezoluție */}
          {workflow && (
            <div className="card space-y-5 border-primary-500/20">
              <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">
                {technical ? 'Flux de Remediere Tehnică' : 'Flux de Rezolvare (SOC)'}
              </h2>

              {workflowError && (
                <div className="bg-red-900/20 border border-red-800/50 rounded-lg p-3 text-red-400 text-sm">{workflowError}</div>
              )}

              {/* Etapa 1: Investigare */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  {alert.investigation_notes
                    ? <CheckCircle2 size={16} className="text-emerald-400" />
                    : <Search size={16} className="text-primary-400" />}
                  <span className="text-sm font-medium text-gray-200">1. Investigare</span>
                </div>
                <textarea
                  className="input h-20 resize-none"
                  placeholder={technical
                    ? 'Ce ai verificat? (configurație, versiuni, log-uri, servicii afectate...)'
                    : 'Ce ai investigat? (context, log-uri verificate, observații inițiale...)'}
                  value={investigationNotes}
                  onChange={e => setInvestigationNotes(e.target.value)}
                  disabled={alert.status === 'RESOLVED'}
                />
                {alert.status !== 'RESOLVED' && (
                  <button
                    onClick={handleInvestigate}
                    disabled={investigating || !investigationNotes.trim()}
                    className="btn-secondary text-sm"
                  >
                    {investigating ? 'Se salvează...' : 'Salvează investigarea'}
                  </button>
                )}
              </div>

              {/* Etapa 2: Acțiune + Rezoluție finală */}
              <div className={`space-y-2 pt-3 border-t border-line-subtle ${!alert.investigation_notes && alert.status !== 'RESOLVED' ? 'opacity-50' : ''}`}>
                <div className="flex items-center gap-2">
                  {alert.status === 'RESOLVED'
                    ? <CheckCircle2 size={16} className="text-emerald-400" />
                    : <ClipboardCheck size={16} className="text-primary-400" />}
                  <span className="text-sm font-medium text-gray-200">2. Acțiune luată &amp; Rezoluție finală</span>
                </div>
                {!alert.investigation_notes && alert.status !== 'RESOLVED' && (
                  <p className="text-xs text-gray-500">Salvează mai întâi investigarea pentru a debloca această etapă.</p>
                )}
                <div className="grid grid-cols-1 gap-2 py-2 sm:grid-cols-3">
                  {availableResolutionActions.map(({ value, label, description, resultText, icon: ActionIcon }) => {
                    const executed = actionTaken.includes(resultText)
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => handleExecuteAction(value)}
                        disabled={alert.status === 'RESOLVED' || !alert.investigation_notes || executingAction !== null || executed}
                        className={`rounded-lg border p-3 text-left transition-colors ${
                          executed
                            ? 'border-emerald-500/40 bg-emerald-500/10'
                            : 'border-line bg-surface-3 hover:border-primary-500/50 hover:bg-primary-500/5'
                        } disabled:cursor-not-allowed disabled:opacity-60`}
                      >
                        <div className="mb-1.5 flex items-center gap-2 text-sm font-medium text-gray-100">
                          {executingAction === value
                            ? <Loader2 size={15} className="animate-spin" />
                            : executed ? <CheckCircle2 size={15} className="text-emerald-400" /> : <ActionIcon size={15} className="text-red-300" />}
                          {executed ? 'Executată' : label}
                        </div>
                        <p className="text-xs leading-relaxed text-gray-500">{description}</p>
                      </button>
                    )
                  })}
                </div>
                <textarea
                  className="input h-20 resize-none"
                  placeholder="Acțiunile executate apar aici. Poți completa cu pași manuali suplimentari..."
                  value={actionTaken}
                  onChange={e => setActionTaken(e.target.value)}
                  disabled={alert.status === 'RESOLVED' || (!alert.investigation_notes)}
                />
                <select
                  className="select text-sm"
                  value={resolutionCategory}
                  onChange={e => setResolutionCategory(e.target.value as ResolutionCategory)}
                  disabled={alert.status === 'RESOLVED' || (!alert.investigation_notes)}
                >
                  {Object.entries(resolutionCategoryLabel).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
                <textarea
                  className="input h-20 resize-none"
                  placeholder="Notițe finale de rezoluție..."
                  value={resolutionNotes}
                  onChange={e => setResolutionNotes(e.target.value)}
                  disabled={alert.status === 'RESOLVED' || (!alert.investigation_notes)}
                />
                {alert.status !== 'RESOLVED' && (
                  <button
                    onClick={handleResolveWorkflow}
                    disabled={resolving || !alert.investigation_notes || !actionTaken.trim() || !resolutionNotes.trim()}
                    className="btn-primary text-sm"
                  >
                    {resolving ? 'Se rezolvă...' : 'Rezolvă alerta'}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Notes */}
          {!readOnly && (
            <div className="card space-y-3">
              <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Observații</h2>
              <textarea
                className="input h-28 resize-none"
                placeholder="Adaugă observații despre această alertă..."
                value={notes}
                onChange={e => setNotes(e.target.value)}
              />
              <button onClick={handleSaveNotes} disabled={saving} className="btn-primary text-sm">
                {saving ? 'Se salvează...' : 'Salvează Observații'}
              </button>
            </div>
          )}
          {readOnly && alert.notes && (
            <div className="card">
              <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-2">Observații</h2>
              <p className="text-gray-300 text-sm">{alert.notes}</p>
            </div>
          )}
        </div>

        {/* Sidebar info */}
        <div className="space-y-5">
          {/* Bank account affected */}
          {alert.bank_account && (
            <div className="card space-y-3">
              <div className="flex items-center gap-2">
                <Landmark size={14} className="text-primary-400" />
                <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Cont Bancar Afectat</h2>
              </div>
              <div className="text-sm space-y-2">
                <div>
                  <div className="text-gray-500 text-xs">Număr cont</div>
                  <div className="text-gray-200 font-mono text-xs">{alert.bank_account.account_number}</div>
                </div>
                <div>
                  <div className="text-gray-500 text-xs">Proprietar</div>
                  <div className="text-gray-200">{alert.bank_account.owner_name}</div>
                </div>
                <div className="flex gap-4">
                  <div>
                    <div className="text-gray-500 text-xs">Tip</div>
                    <div className="text-gray-200 capitalize">{alert.bank_account.account_type}</div>
                  </div>
                  <div>
                    <div className="text-gray-500 text-xs">Profil risc</div>
                    <div className="text-gray-200 capitalize">{alert.bank_account.risk_profile}</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Status */}
          <div className="card space-y-3">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Status</h2>
            <StatusBadge status={alert.status} />
            {!readOnly && !workflow && (
              <div className="space-y-2 pt-1">
                {(['NEW', 'IN_PROGRESS', 'RESOLVED'] as const).map(s => (
                  <button
                    key={s}
                    onClick={() => handleStatusChange(s)}
                    disabled={saving || alert.status === s}
                    className={`w-full text-sm py-1.5 px-3 rounded-lg border transition-colors ${
                      alert.status === s
                        ? 'border-primary-500/40 text-primary-400 bg-primary-500/10'
                        : 'border-gray-700 text-gray-400 hover:border-gray-600 hover:text-gray-200'
                    }`}
                  >
                    {s === 'NEW' ? 'New' : s === 'IN_PROGRESS' ? 'In Progress' : 'Resolved'}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Timestamps */}
          <div className="card space-y-3">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Timestamps</h2>
            <div className="text-sm space-y-2">
              <div>
                <div className="text-gray-500 text-xs">Creat</div>
                <div className="text-gray-300">{formatDate(alert.created_at)}</div>
              </div>
              <div>
                <div className="text-gray-500 text-xs">Modificat</div>
                <div className="text-gray-300">{formatDate(alert.updated_at)}</div>
              </div>
            </div>
          </div>

          {/* History */}
          {alert.history.length > 0 && (
            <div className="card space-y-3">
              <div className="flex items-center gap-2">
                <Clock size={14} className="text-gray-500" />
                <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Istoric</h2>
              </div>
              <div className="space-y-2">
                {alert.history.slice().reverse().map(h => (
                  <div key={h.id} className="border-l-2 border-gray-700 pl-3 text-sm">
                    <div className="text-gray-300">{h.action}</div>
                    <div className="text-gray-500 text-xs">
                      {h.performed_by && <span>{h.performed_by} · </span>}
                      {formatDate(h.created_at)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
