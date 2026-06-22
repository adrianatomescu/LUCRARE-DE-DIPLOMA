import { useState } from 'react'
import type { User, UserRole } from '../types'
import { login as apiLogin, logout as apiLogout, verifyTwoFactor as apiVerifyTwoFactor } from '../api/auth'

export function useAuth() {
  const [user, setUser] = useState<User | null>(() => {
    const stored = localStorage.getItem('user')
    return stored ? JSON.parse(stored) : null
  })
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('token'))

  const login = async (identifier: string, password: string, role: UserRole) => {
    const res = await apiLogin(identifier, password, role)
    return res.data
  }

  const verifyTwoFactor = async (challengeToken: string, code: string) => {
    const res = await apiVerifyTwoFactor(challengeToken, code)
    const { access_token, user: userData } = res.data
    localStorage.setItem('token', access_token)
    localStorage.setItem('user', JSON.stringify(userData))
    setToken(access_token)
    setUser(userData)
    return userData
  }

  const logout = () => {
    // Invalidează tokenul în Redis (blacklist) — fire-and-forget
    apiLogout().catch(() => {})
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setToken(null)
    setUser(null)
  }

  const isAuthenticated = !!token && !!user
  const hasRole = (...roles: UserRole[]) => !!user && roles.includes(user.role)

  return { user, token, isAuthenticated, login, verifyTwoFactor, logout, hasRole }
}
