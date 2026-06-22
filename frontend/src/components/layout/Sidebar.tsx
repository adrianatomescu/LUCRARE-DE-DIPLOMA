import { useCallback, useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Shield, LayoutDashboard, Bell, Users, Settings, BarChart2, ClipboardList, LogOut, Sliders, Landmark, Activity, ShieldAlert, BarChart3, Database } from 'lucide-react'
import type { User } from '../../types'
import clsx from 'clsx'
import { getUnseenAlertCount } from '../../api/alerts'

interface Props { user: User; onLogout: () => void }

const adminLinks = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/alerts', label: 'Alerte', icon: Bell },
  { to: '/alerts/history', label: 'Istoric Alerte', icon: ClipboardList },
  { to: '/admin/bank-accounts', label: 'Conturi Bancare', icon: Landmark },
  { to: '/admin/notifications', label: 'Notificări', icon: Bell },
  { to: '/admin/users', label: 'Utilizatori', icon: Users },
  { to: '/admin/system-status', label: 'Stare Sistem', icon: Activity },
  { to: '/admin/database', label: 'Baza de Date', icon: Database },
]

const analystLinks = [
  { to: '/analyst/dashboard', label: 'Analiză SOC', icon: BarChart3 },
  { to: '/alerts', label: 'Coada Mea', icon: Bell },
]

const engineerLinks = [
  { to: '/engineer/assigned-alerts', label: 'Alerte Atribuite', icon: Bell },
  { to: '/alerts/history', label: 'Istoric Alerte', icon: ClipboardList },
  { to: '/engineer/risk-thresholds', label: 'Praguri Risc', icon: Sliders },
  { to: '/engineer/rules', label: 'Reguli', icon: Settings },
  { to: '/engineer/simulator', label: 'Simulator', icon: BarChart2 },
]

const managerLinks = [
  { to: '/manager/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/manager/critical-alerts', label: 'Alerte Critice', icon: Bell },
  { to: '/manager/notifications', label: 'Notificări CRITICAL', icon: ShieldAlert },
  { to: '/manager/report', label: 'Raport', icon: ClipboardList },
]

const auditorLinks = [
  { to: '/auditor/alerts', label: 'Alerte', icon: Bell },
  { to: '/auditor/notifications', label: 'Notificări', icon: Bell },
  { to: '/auditor/stats', label: 'Statistici', icon: BarChart3 },
  { to: '/auditor/report', label: 'Raport', icon: ClipboardList },
  { to: '/auditor/audit-log', label: 'Jurnal Audit', icon: ClipboardList },
]

const roleLinks: Record<string, typeof adminLinks> = {
  ADMINISTRATOR: adminLinks,
  SECURITY_ANALYST: analystLinks,
  SECURITY_ENGINEER: engineerLinks,
  MANAGER: managerLinks,
  AUDITOR: auditorLinks,
}

const roleLabel: Record<string, string> = {
  ADMINISTRATOR: 'Administrator',
  SECURITY_ANALYST: 'Security Analyst',
  SECURITY_ENGINEER: 'Security Engineer',
  MANAGER: 'Manager',
  AUDITOR: 'Auditor',
}

export default function Sidebar({ user, onLogout }: Props) {
  const links = roleLinks[user.role] || []
  const location = useLocation()
  const [unseenCount, setUnseenCount] = useState(0)

  const refreshUnseenCount = useCallback(async () => {
    if (user.role !== 'SECURITY_ANALYST') return
    try {
      const response = await getUnseenAlertCount()
      setUnseenCount(response.data.unseen_count)
    } catch {
      // Polling-ul nu trebuie să întrerupă navigarea dacă backend-ul e temporar indisponibil.
    }
  }, [user.role])

  useEffect(() => {
    if (user.role !== 'SECURITY_ANALYST') return
    refreshUnseenCount()
    const interval = window.setInterval(refreshUnseenCount, 3_000)
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') refreshUnseenCount()
    }
    window.addEventListener('focus', refreshUnseenCount)
    window.addEventListener('alerts:unseen-changed', refreshUnseenCount)
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', refreshUnseenCount)
      window.removeEventListener('alerts:unseen-changed', refreshUnseenCount)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [refreshUnseenCount, user.role])

  useEffect(() => {
    if (user.role === 'SECURITY_ANALYST') refreshUnseenCount()
  }, [location.pathname, refreshUnseenCount, user.role])

  return (
    <aside className="w-64 bg-surface-2 border-r border-line flex flex-col h-screen sticky top-0">
      {/* Logo */}
      <div className="flex items-center gap-3 px-6 py-5 border-b border-line">
        <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-gradient-main shadow-lg shadow-primary-500/30">
          <Shield size={20} className="text-white" />
        </div>
        <div>
          <div className="font-bold text-sm leading-tight gradient-text">CoreShield</div>
          <div className="text-xs text-gray-500">Security Engine</div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {links.map(({ to, label, icon: Icon }) => {
          const isAnalystQueue = user.role === 'SECURITY_ANALYST' && to === '/alerts'
          return (
          <NavLink
            key={to}
            to={to}
            end={to === '/alerts'}
            className={({ isActive }) =>
              clsx(
                'group flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150',
                isActive
                  ? 'bg-primary-500/15 text-accent-purple-l border border-primary-500/35'
                  : 'text-gray-400 border border-transparent hover:text-gray-100 hover:bg-surface-hover'
              )
            }
          >
            <span className="relative flex-shrink-0">
              <Icon
                size={18}
                className={clsx(isAnalystQueue && unseenCount > 0 && 'text-amber-300 animate-[bounce_1s_ease-in-out_infinite]')}
              />
              {isAnalystQueue && unseenCount > 0 && (
                <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-surface-2" />
              )}
            </span>
            <span className="flex-1">{label}</span>
            {isAnalystQueue && unseenCount > 0 && (
              <span
                className="min-w-5 rounded-full bg-red-500 px-1.5 py-0.5 text-center text-[10px] font-bold leading-none text-white"
                title={`${unseenCount} alerte noi atribuite`}
                aria-label={`${unseenCount} alerte noi atribuite`}
              >
                {unseenCount > 99 ? '99+' : unseenCount}
              </span>
            )}
          </NavLink>
          )
        })}
      </nav>

      {/* User */}
      <div className="px-4 py-4 border-t border-line">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-8 h-8 rounded-full bg-gradient-main flex items-center justify-center text-white text-sm font-bold">
            {user.username[0].toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-medium text-gray-200 truncate">{user.username}</div>
            <div className="text-xs text-gray-500">{roleLabel[user.role]}</div>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="flex items-center gap-2 text-gray-500 hover:text-red-400 text-sm transition-colors w-full"
        >
          <LogOut size={15} />
          Deconectare
        </button>
      </div>
    </aside>
  )
}
