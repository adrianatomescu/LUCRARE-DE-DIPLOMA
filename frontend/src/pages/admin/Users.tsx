import { useEffect, useState } from 'react'
import { Plus, Edit2, Trash2, UserCheck, UserX } from 'lucide-react'
import { getUsers, deleteUser, updateUser, createUser } from '../../api/users'
import type { User } from '../../types'
import { formatDate } from '../../utils/risk'

const ROLE_LABELS: Record<string, string> = {
  ADMINISTRATOR: 'Administrator', SECURITY_ANALYST: 'Security Analyst',
  SECURITY_ENGINEER: 'Security Engineer', MANAGER: 'Manager', AUDITOR: 'Auditor',
}

export default function AdminUsers() {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [editUser, setEditUser] = useState<User | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({ username: '', email: '', role: 'SECURITY_ANALYST', password: '' })
  const [saving, setSaving] = useState(false)

  const load = () => getUsers().then(r => { setUsers(r.data); setLoading(false) })
  useEffect(() => { load() }, [])

  const handleToggleActive = async (u: User) => {
    await updateUser(u.id, { is_active: !u.is_active })
    load()
  }

  const handleDelete = async (id: number) => {
    if (!confirm('Ești sigur că vrei să ștergi acest utilizator?')) return
    await deleteUser(id)
    load()
  }

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editUser) return
    setSaving(true)
    await updateUser(editUser.id, { role: form.role as any, email: form.email })
    setSaving(false)
    setEditUser(null)
    load()
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    await createUser({ ...form, role: form.role as any })
    setSaving(false)
    setShowCreate(false)
    setForm({ username: '', email: '', role: 'SECURITY_ANALYST', password: '' })
    load()
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold gradient-text">Gestionare Utilizatori</h1>
        <div className="flex items-center gap-3">
          <button onClick={() => setShowCreate(true)} className="btn-primary flex items-center gap-2 text-sm">
            <Plus size={16} /> Utilizator Nou
          </button>
        </div>
      </div>

      {/* Create modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="bg-surface-2 border border-gray-700 rounded-xl p-6 w-full max-w-md">
            <h2 className="text-lg font-semibold text-white mb-4">Utilizator Nou</h2>
            <form onSubmit={handleCreate} className="space-y-3">
              {[['Username', 'username', 'text'], ['Email', 'email', 'email'], ['Parolă', 'password', 'password']].map(([label, key, type]) => (
                <div key={key}>
                  <label className="text-sm text-gray-400 block mb-1">{label}</label>
                  <input className="input" type={type} required value={(form as any)[key]} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))} />
                </div>
              ))}
              <div>
                <label className="text-sm text-gray-400 block mb-1">Rol</label>
                <select className="select" value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
                  {Object.entries(ROLE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Se creează...' : 'Creează'}</button>
                <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary">Anulare</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit modal */}
      {editUser && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="bg-surface-2 border border-gray-700 rounded-xl p-6 w-full max-w-md">
            <h2 className="text-lg font-semibold text-white mb-4">Editare: {editUser.username}</h2>
            <form onSubmit={handleEditSubmit} className="space-y-3">
              <div>
                <label className="text-sm text-gray-400 block mb-1">Email</label>
                <input className="input" type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
              </div>
              <div>
                <label className="text-sm text-gray-400 block mb-1">Rol</label>
                <select className="select" value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
                  {Object.entries(ROLE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Se salvează...' : 'Salvează'}</button>
                <button type="button" onClick={() => setEditUser(null)} className="btn-secondary">Anulare</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {loading ? (
        <div className="text-gray-500">Se încarcă...</div>
      ) : (
        <div className="card p-0 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-800 bg-surface-3">
                {['#', 'Username', 'Email autentificare', 'Email 2FA', 'Rol', 'Status', 'Creat', 'Acțiuni'].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-gray-400 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id} className="border-b border-gray-800/50 hover:bg-surface-3/50 transition-colors">
                  <td className="px-4 py-3 text-gray-500">{u.id}</td>
                  <td className="px-4 py-3 text-gray-100 font-medium">{u.username}</td>
                  <td className="px-4 py-3 text-gray-400">{u.email}</td>
                  <td className="px-4 py-3 text-primary-300">{u.two_factor_email || u.email}</td>
                  <td className="px-4 py-3 text-gray-300">{ROLE_LABELS[u.role]}</td>
                  <td className="px-4 py-3">
                    <span className={u.is_active ? 'badge-resolved' : 'badge-critical'}>
                      {u.is_active ? 'Activ' : 'Inactiv'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500">{formatDate(u.created_at)}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button
                        onClick={() => { setEditUser(u); setForm({ ...form, email: u.email, role: u.role }) }}
                        className="text-gray-500 hover:text-accent-purple-l transition-colors"
                        title="Editare"
                      >
                        <Edit2 size={15} />
                      </button>
                      <button
                        onClick={() => handleToggleActive(u)}
                        className="text-gray-500 hover:text-yellow-400 transition-colors"
                        title={u.is_active ? 'Dezactivare' : 'Activare'}
                      >
                        {u.is_active ? <UserX size={15} /> : <UserCheck size={15} />}
                      </button>
                      <button
                        onClick={() => handleDelete(u.id)}
                        className="text-gray-500 hover:text-red-400 transition-colors"
                        title="Ștergere"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
