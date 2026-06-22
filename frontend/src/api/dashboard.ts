import api from './client'
import type { DashboardStats, RiskLevel } from '../types'

export const getDashboardStats = () => api.get<DashboardStats>('/dashboard/stats')
export interface AnalystOverview {
  total_assigned: number
  active: number
  resolved: number
  unseen: number
  by_risk_level: Record<RiskLevel, number>
  by_status: Record<string, number>
  series: Array<{ date: string; received: number; resolved: number }>
}

export const getAnalystOverview = () =>
  api.get<AnalystOverview>('/dashboard/analyst-overview')
export const getCriticalAlerts = () => api.get('/dashboard/critical-alerts')
export const getSummaryReport = () => api.get('/dashboard/report')

export interface TrendPoint {
  date: string
  LOW: number
  MEDIUM: number
  HIGH: number
  CRITICAL: number
}

export const getTrend = (days = 7) =>
  api.get<{ days: number; series: TrendPoint[] }>('/dashboard/trend', { params: { days } })

export interface BankAccountStats {
  total_accounts: number
  accounts_with_alerts_last_week: number
  accounts_with_active_alerts: number
}

export const getBankAccountStats = () =>
  api.get<BankAccountStats>('/dashboard/bank-account-stats')
