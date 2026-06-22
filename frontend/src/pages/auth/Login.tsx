import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Lock, UserPlus, Eye, EyeOff, MailCheck } from 'lucide-react'
import DarkVeil from '../../components/background/DarkVeil'
import type { LoginChallenge, User, UserRole } from '../../types'
import './auth.css'

interface Props {
  onLogin: (identifier: string, password: string, role: UserRole) => Promise<LoginChallenge>
  onVerifyTwoFactor: (challengeToken: string, code: string) => Promise<User>
}

const ROUTES: Record<string, string> = {
  ADMINISTRATOR: '/dashboard',
  SECURITY_ANALYST: '/alerts',
  SECURITY_ENGINEER: '/engineer/risk-thresholds',
  MANAGER: '/manager/dashboard',
  AUDITOR: '/auditor/alerts',
}

const ROLE_LABELS: Record<string, string> = {
  ADMINISTRATOR: 'Administrator',
  SECURITY_ANALYST: 'Security Analyst',
  SECURITY_ENGINEER: 'Security Engineer',
  MANAGER: 'Manager',
  AUDITOR: 'Auditor',
}

export default function Login({ onLogin, onVerifyTwoFactor }: Props) {
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('ADMINISTRATOR')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [challenge, setChallenge] = useState<LoginChallenge | null>(null)
  const [code, setCode] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (challenge) {
        const user = await onVerifyTwoFactor(challenge.challenge_token, code)
        navigate(ROUTES[user.role] || '/alerts')
      } else {
        const result = await onLogin(username, password, role as UserRole)
        setChallenge(result)
      }
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Autentificare eșuată')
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
        className="glass-card"
      >
        <Link
          to="/register"
          className="create-account-link"
          aria-label="Creează cont"
          title="Creează cont nou"
        >
          <UserPlus size={18} />
        </Link>

        <div className="icon-container">
          <div className="lock-icon">
            <Lock size={20} />
          </div>
        </div>

        <h2 className="login-title">Autentificare</h2>
        <p className="login-subtitle">
          {challenge
            ? challenge.setup_required
              ? `Configurează Google Authenticator pentru contul asociat cu ${challenge.masked_email}.`
              : 'Introdu codul curent generat de Google Authenticator.'
            : 'Conectează-te cu username-ul sau emailul pentru a accesa platforma SOAR.'}
        </p>

        <form onSubmit={handleSubmit}>
          {!challenge ? (
            <>
          <div className="input-group">
            <label className="input-label">Username sau email</label>
            <input
              type="text"
              className="auth-input"
              placeholder="username sau nume@domeniu.ro"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoFocus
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
              {Object.entries(ROLE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>

          <div className="input-group">
            <label className="input-label">Parolă</label>
            <div className="password-field">
              <input
                type={showPassword ? 'text' : 'password'}
                className="auth-input auth-input-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Ascunde parola' : 'Afișează parola'}
                title={showPassword ? 'Ascunde parola' : 'Afișează parola'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
            </>
          ) : (
            <div className="input-group">
              {challenge.setup_required && (
                <div className="mb-5 rounded-xl border border-primary-500/30 bg-white p-3 text-center">
                  {challenge.qr_code_data_url ? (
                    <img
                      src={challenge.qr_code_data_url}
                      alt="Cod QR Google Authenticator"
                      className="mx-auto h-44 w-44"
                    />
                  ) : (
                    <p className="text-xs text-gray-700">QR indisponibil. Folosește cheia manuală.</p>
                  )}
                  {challenge.manual_key && (
                    <div className="mt-2 break-all font-mono text-xs text-gray-800">
                      Cheie: {challenge.manual_key}
                    </div>
                  )}
                </div>
              )}
              <label className="input-label">Cod de autentificare</label>
              <div className="password-field">
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  className="auth-input auth-input-password"
                  placeholder="000000"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  autoComplete="one-time-code"
                  autoFocus
                  required
                />
                <MailCheck size={18} className="password-toggle pointer-events-none" />
              </div>
              {challenge.setup_required && (
                <p className="helper-copy">Scanează QR-ul, apoi introdu codul de 6 cifre pentru a finaliza asocierea.</p>
              )}
            </div>
          )}

          <button type="submit" className="auth-btn" disabled={loading}>
            {loading ? 'Se verifică...' : challenge ? 'Verifică codul' : 'Continuă'}
          </button>
          {challenge && (
            <button
              type="button"
              className="back-link mt-3 w-full text-center"
              onClick={() => { setChallenge(null); setCode(''); setError('') }}
            >
              ← Reia autentificarea
            </button>
          )}
        </form>

        {error ? <p className="auth-error">{error}</p> : null}

        <p className="helper-copy">
          Pentru un cont nou, folosește pictograma de adăugare și confirmă acțiunea cu
          un cont de administrator.
        </p>

        <div className="back-link-container">
          <Link to="/" className="back-link">← Înapoi la pagina principală</Link>
        </div>
      </motion.div>
    </div>
  )
}
