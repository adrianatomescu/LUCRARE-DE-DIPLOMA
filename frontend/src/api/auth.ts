import api from './client'
import type { LoginChallenge, User, UserRole } from '../types'

export const login = (identifier: string, password: string, role: UserRole) =>
  api.post<LoginChallenge>('/auth/login', { identifier, password, role })

export const verifyTwoFactor = (challenge_token: string, code: string) =>
  api.post<{ access_token: string; token_type: string; user: User }>('/auth/verify-2fa', { challenge_token, code })

export const getMe = () => api.get<User>('/auth/me')

export const logout = () => api.post('/auth/logout')
