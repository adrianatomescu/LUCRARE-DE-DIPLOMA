import { useEffect } from 'react'
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from './hooks/useAuth'
import Layout from './components/layout/Layout'
import Landing from './pages/landing/Landing'
import Login from './pages/auth/Login'
import CreateUser from './pages/auth/CreateUser'

// Admin
import AdminDashboard from './pages/admin/Dashboard'
import AdminUsers from './pages/admin/Users'
import BankAccounts from './pages/admin/BankAccounts'
import AdminNotifications from './pages/admin/Notifications'
import SystemStatus from './pages/admin/SystemStatus'
import DatabaseViewer from './pages/admin/DatabaseViewer'

// Alerts (shared)
import AlertsList from './pages/alerts/AlertsList'
import AlertDetail from './pages/alerts/AlertDetail'
import CreateAlert from './pages/alerts/CreateAlert'
import AnalystDashboard from './pages/analyst/Dashboard'

// Engineer
import RiskThresholds from './pages/engineer/RiskThresholds'
import Rules from './pages/engineer/Rules'
import Simulator from './pages/engineer/Simulator'
import AssignedAlerts from './pages/engineer/AssignedAlerts'

// Manager
import ManagerDashboard from './pages/manager/ManagerDashboard'
import CriticalAlerts from './pages/manager/CriticalAlerts'
import Report from './pages/manager/Report'
import ManagerNotifications from './pages/manager/ManagerNotifications'

// Auditor
import AuditorAlerts from './pages/auditor/AuditorAlerts'
import AuditorReport from './pages/auditor/AuditorReport'
import AuditLog from './pages/auditor/AuditLog'
import AuditorNotifications from './pages/auditor/AuditorNotifications'
import AuditorStats from './pages/auditor/AuditorStats'

function RequireAuth({ children, roles }: { children: React.ReactNode; roles?: string[] }) {
  const { isAuthenticated, user } = useAuth()
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (roles && user && !roles.includes(user.role)) return <Navigate to="/unauthorized" replace />
  return <>{children}</>
}

export default function App() {
  const auth = useAuth()
  const navigate = useNavigate()

  // Dacă browserul restaurează o pagină din bfcache (back/forward) după ce
  // utilizatorul s-a delogat în alt tab/fereastră, localStorage-ul nu mai are
  // token — re-validăm starea de autentificare ca să nu rămână blocat pe o
  // pagină protejată afișată din cache.
  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return
      const hasToken = !!localStorage.getItem('token')
      if (!hasToken && auth.isAuthenticated) {
        auth.logout()
        navigate('/login', { replace: true })
      }
    }
    window.addEventListener('pageshow', handlePageShow)
    return () => window.removeEventListener('pageshow', handlePageShow)
  }, [auth, navigate])

  const handleLogout = () => {
    auth.logout()
    navigate('/login')
  }

  if (!auth.isAuthenticated) {
    return (
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login onLogin={auth.login} onVerifyTwoFactor={auth.verifyTwoFactor} />} />
        <Route path="/register" element={<CreateUser />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }

  const dashboardPath =
    auth.user?.role === 'ADMINISTRATOR' ? '/dashboard'
    : auth.user?.role === 'MANAGER' ? '/manager/dashboard'
    : auth.user?.role === 'SECURITY_ENGINEER' ? '/engineer/risk-thresholds'
    : auth.user?.role === 'AUDITOR' ? '/auditor/alerts'
    : '/alerts'

  return (
    <Routes>
      {/* Landing ramane prima pagina, indiferent de sesiunea existenta */}
      <Route path="/" element={<Landing ctaTo={dashboardPath} />} />
      <Route path="/login" element={<Navigate to={dashboardPath} replace />} />

      <Route element={<Layout user={auth.user!} onLogout={handleLogout} />}>

        {/* Admin */}
        <Route path="/dashboard" element={
          <RequireAuth roles={['ADMINISTRATOR']}>
            <AdminDashboard />
          </RequireAuth>
        } />
        <Route path="/admin/users" element={
          <RequireAuth roles={['ADMINISTRATOR']}>
            <AdminUsers />
          </RequireAuth>
        } />
        <Route path="/admin/bank-accounts" element={
          <RequireAuth roles={['ADMINISTRATOR']}>
            <BankAccounts />
          </RequireAuth>
        } />
        <Route path="/admin/notifications" element={
          <RequireAuth roles={['ADMINISTRATOR']}>
            <AdminNotifications />
          </RequireAuth>
        } />
        <Route path="/admin/system-status" element={
          <RequireAuth roles={['ADMINISTRATOR']}>
            <SystemStatus />
          </RequireAuth>
        } />
        <Route path="/admin/database" element={
          <RequireAuth roles={['ADMINISTRATOR']}>
            <DatabaseViewer />
          </RequireAuth>
        } />

        {/* Alerts (Admin + Analyst + Engineer) */}
        <Route path="/alerts" element={
          <RequireAuth roles={['ADMINISTRATOR', 'SECURITY_ANALYST', 'SECURITY_ENGINEER']}>
            <AlertsList
              canWrite={auth.user?.role === 'ADMINISTRATOR'}
              mine={auth.user?.role === 'SECURITY_ANALYST'}
              liveSimulation={auth.user?.role === 'SECURITY_ANALYST'}
              title={auth.user?.role === 'SECURITY_ANALYST' ? 'Coada Mea de Alerte' : 'Alerte de Securitate'}
            />
          </RequireAuth>
        } />
        <Route path="/alerts/create" element={
          <RequireAuth roles={['ADMINISTRATOR']}>
            <CreateAlert />
          </RequireAuth>
        } />
        <Route path="/alerts/history" element={
          <RequireAuth roles={['ADMINISTRATOR', 'SECURITY_ANALYST', 'SECURITY_ENGINEER']}>
            <AlertsList
              historyOnly
              mine={auth.user?.role === 'SECURITY_ANALYST'}
              title="Istoric Alerte Rezolvate"
            />
          </RequireAuth>
        } />
        <Route path="/alerts/:id" element={
          <RequireAuth roles={['ADMINISTRATOR', 'SECURITY_ANALYST', 'SECURITY_ENGINEER']}>
            <AlertDetail
              technical={auth.user?.role === 'SECURITY_ENGINEER'}
              workflow={auth.user?.role === 'SECURITY_ANALYST' || auth.user?.role === 'SECURITY_ENGINEER'}
            />
          </RequireAuth>
        } />

        {/* Analyst */}
        <Route path="/analyst/dashboard" element={
          <RequireAuth roles={['SECURITY_ANALYST']}>
            <AnalystDashboard />
          </RequireAuth>
        } />

        {/* Engineer */}
        <Route path="/engineer/risk-thresholds" element={
          <RequireAuth roles={['ADMINISTRATOR', 'SECURITY_ENGINEER']}>
            <RiskThresholds />
          </RequireAuth>
        } />
        <Route path="/engineer/rules" element={
          <RequireAuth roles={['ADMINISTRATOR', 'SECURITY_ENGINEER']}>
            <Rules />
          </RequireAuth>
        } />
        <Route path="/engineer/simulator" element={
          <RequireAuth roles={['ADMINISTRATOR', 'SECURITY_ENGINEER']}>
            <Simulator />
          </RequireAuth>
        } />
        <Route path="/engineer/assigned-alerts" element={
          <RequireAuth roles={['ADMINISTRATOR', 'SECURITY_ENGINEER']}>
            <AssignedAlerts />
          </RequireAuth>
        } />

        {/* Manager */}
        <Route path="/manager/dashboard" element={
          <RequireAuth roles={['ADMINISTRATOR', 'MANAGER']}>
            <ManagerDashboard />
          </RequireAuth>
        } />
        <Route path="/manager/critical-alerts" element={
          <RequireAuth roles={['ADMINISTRATOR', 'MANAGER']}>
            <CriticalAlerts />
          </RequireAuth>
        } />
        <Route path="/manager/report" element={
          <RequireAuth roles={['ADMINISTRATOR', 'MANAGER']}>
            <Report />
          </RequireAuth>
        } />
        <Route path="/manager/notifications" element={
          <RequireAuth roles={['ADMINISTRATOR', 'MANAGER']}>
            <ManagerNotifications />
          </RequireAuth>
        } />

        {/* Auditor */}
        <Route path="/auditor/alerts" element={
          <RequireAuth roles={['ADMINISTRATOR', 'AUDITOR']}>
            <AuditorAlerts />
          </RequireAuth>
        } />
        <Route path="/auditor/alerts/:id" element={
          <RequireAuth roles={['ADMINISTRATOR', 'AUDITOR']}>
            <AlertDetail readOnly={true} />
          </RequireAuth>
        } />
        <Route path="/auditor/report" element={
          <RequireAuth roles={['ADMINISTRATOR', 'AUDITOR']}>
            <AuditorReport />
          </RequireAuth>
        } />
        <Route path="/auditor/audit-log" element={
          <RequireAuth roles={['ADMINISTRATOR', 'AUDITOR']}>
            <AuditLog />
          </RequireAuth>
        } />
        <Route path="/auditor/notifications" element={
          <RequireAuth roles={['ADMINISTRATOR', 'AUDITOR']}>
            <AuditorNotifications />
          </RequireAuth>
        } />
        <Route path="/auditor/stats" element={
          <RequireAuth roles={['ADMINISTRATOR', 'AUDITOR']}>
            <AuditorStats />
          </RequireAuth>
        } />

        {/* Fallback */}
        <Route path="/unauthorized" element={
          <div className="p-12 text-center text-gray-500">
            <div className="text-4xl mb-3">🔒</div>
            <div className="text-lg text-gray-300">Acces interzis</div>
            <div className="text-sm mt-1">Nu ai permisiunea să accesezi această pagină.</div>
          </div>
        } />
        <Route path="*" element={<Navigate to={dashboardPath} replace />} />
      </Route>
    </Routes>
  )
}
