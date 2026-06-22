import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { UserPlus, ShieldCheck } from 'lucide-react'
import DarkVeil from '../../components/background/DarkVeil'
import api from '../../api/client'
import { login as apiLogin, verifyTwoFactor } from '../../api/auth'
import type { LoginChallenge, UserRole } from '../../types'
import './auth.css'

const ROLE_LABELS: Record<string, string> = {
  ADMINISTRATOR: 'Administrator',
  SECURITY_ANALYST: 'Security Analyst',
  SECURITY_ENGINEER: 'Security Engineer',
  MANAGER: 'Manager',
  AUDITOR: 'Auditor',
}

export default function CreateUser() {
  // Date cont nou
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('SECURITY_ANALYST')

  // Confirmare administrator
  const [adminUser, setAdminUser] = useState('')
  const [adminPass, setAdminPass] = useState('')
  const [adminChallenge, setAdminChallenge] = useState<LoginChallenge | null>(null)
  const [adminCode, setAdminCode] = useState('')

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)
    try {
      if (!adminChallenge) {
        const auth = await apiLogin(adminUser, adminPass, 'ADMINISTRATOR' as UserRole)
        setAdminChallenge(auth.data)
        setSuccess(auth.data.setup_required
          ? 'Scanează codul QR cu Google Authenticator, apoi introdu codul generat.'
          : 'Introdu codul curent din Google Authenticator pentru confirmarea administratorului.')
        return
      }

      // Confirmarea administratorului este protejată de același flux 2FA.
      const auth = await verifyTwoFactor(adminChallenge.challenge_token, adminCode)
      const { access_token, user } = auth.data
      if (user.role !== 'ADMINISTRATOR') {
        throw new Error('Contul de confirmare trebuie să fie de administrator.')
      }

      // 2. Creare utilizator nou cu token-ul de admin
      await api.post(
        '/users',
        { username, email, password, role },
        { headers: { Authorization: `Bearer ${access_token}` } }
      )

      setSuccess(`Contul „${username}” a fost creat cu succes.`)
      setUsername('')
      setEmail('')
      setPassword('')
      setRole('SECURITY_ANALYST')
      setAdminUser('')
      setAdminPass('')
      setAdminChallenge(null)
      setAdminCode('')
    } catch (err: any) {
      setError(
        err?.response?.data?.detail ||
          err?.message ||
          'Crearea contului a eșuat. Verifică datele introduse.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-bg">
        <DarkVeil speed={0.3} />
      </div>
      <div className="auth-vignette" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="glass-card glass-card-wide"
      >
        <div className="icon-container">
          <div className="lock-icon">
            <UserPlus size={20} />
          </div>
        </div>

        <h2 className="login-title">Cont nou</h2>
        <p className="login-subtitle">Creează un cont nou de operator pentru platformă.</p>

        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label className="input-label">Utilizator</label>
            <input
              type="text"
              className="auth-input"
              placeholder="nume.utilizator"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="off"
              required
            />
          </div>

          <div className="input-group">
            <label className="input-label">Email</label>
            <input
              type="email"
              className="auth-input"
              placeholder="operator@domeniu.ro"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="off"
              required
            />
          </div>

          <div className="input-group">
            <label className="input-label">Parolă</label>
            <input
              type="password"
              className="auth-input"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          </div>

          <div className="input-group">
            <label className="input-label">Rol</label>
            <select
              className="auth-input"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              {Object.entries(ROLE_LABELS).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </div>

          <div className="form-section-label">
            <ShieldCheck size={14} /> Confirmare administrator
          </div>

          {!adminChallenge ? (
            <>
          <div className="input-group">
            <label className="input-label">Username sau email administrator</label>
            <input
              type="text"
              className="auth-input"
              placeholder="admin"
              value={adminUser}
              onChange={(e) => setAdminUser(e.target.value)}
              autoComplete="off"
              required
            />
          </div>

          <div className="input-group">
            <label className="input-label">Parolă administrator</label>
            <input
              type="password"
              className="auth-input"
              placeholder="••••••••"
              value={adminPass}
              onChange={(e) => setAdminPass(e.target.value)}
              autoComplete="off"
              required
            />
          </div>
            </>
          ) : (
            <div className="input-group">
              {adminChallenge.setup_required && (
                <div className="mb-4 rounded-xl border border-primary-500/30 bg-white p-3 text-center">
                  {adminChallenge.qr_code_data_url && (
                    <img src={adminChallenge.qr_code_data_url} alt="QR Authenticator administrator" className="mx-auto h-40 w-40" />
                  )}
                  {adminChallenge.manual_key && (
                    <div className="mt-2 break-all font-mono text-xs text-gray-800">Cheie: {adminChallenge.manual_key}</div>
                  )}
                </div>
              )}
              <label className="input-label">Cod 2FA administrator</label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                className="auth-input"
                placeholder="000000"
                value={adminCode}
                onChange={e => setAdminCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                autoComplete="one-time-code"
                required
              />
            </div>
          )}

          <button type="submit" className="auth-btn" disabled={loading}>
            {loading ? 'Se verifică...' : adminChallenge ? 'Confirmă și creează contul' : 'Trimite cod administratorului'}
          </button>
        </form>

        {error ? <p className="auth-error">{error}</p> : null}
        {success ? <p className="auth-success">{success}</p> : null}

        <div className="back-link-container">
          <Link to="/login" className="back-link">← Înapoi la autentificare</Link>
        </div>
      </motion.div>
    </div>
  )
}
