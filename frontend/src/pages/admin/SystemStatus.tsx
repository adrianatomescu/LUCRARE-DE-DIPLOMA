import { useEffect, useState } from 'react'
import { Activity, CheckCircle, XCircle, RefreshCw } from 'lucide-react'
import { getSystemStatus, type ServiceStatus } from '../../api/system'

export default function SystemStatus() {
  const [services, setServices] = useState<ServiceStatus[]>([])
  const [loading, setLoading] = useState(true)

  const load = () => {
    setLoading(true)
    getSystemStatus()
      .then(r => setServices(r.data.services))
      .catch(() => setServices([]))
      .finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [])

  return (
    <div className="p-6 max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Activity size={22} className="text-primary-400" />
          <h1 className="text-2xl font-bold gradient-text">Stare Sistem</h1>
        </div>
        <button onClick={load} className="btn-secondary text-sm inline-flex items-center gap-2">
          <RefreshCw size={14} /> Reîmprospătează
        </button>
      </div>

      {loading ? (
        <div className="text-gray-500 text-center py-12">Se verifică serviciile...</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {services.map(s => {
            const online = s.status === 'online'
            return (
              <div key={s.name} className="card flex items-center gap-4">
                {online
                  ? <CheckCircle size={28} className="text-emerald-400 flex-shrink-0" />
                  : <XCircle size={28} className="text-red-400 flex-shrink-0" />}
                <div className="min-w-0">
                  <div className="text-gray-100 font-semibold">{s.name}</div>
                  <div className={`text-sm ${online ? 'text-emerald-300' : 'text-red-300'}`}>
                    {online ? 'Online' : 'Offline'}
                  </div>
                  <div className="text-gray-500 text-xs truncate">{s.detail}</div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
