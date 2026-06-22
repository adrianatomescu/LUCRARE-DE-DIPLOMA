import api from './client'
import type { RiskThreshold, ClassificationRule } from '../types'

export const getThresholds = () => api.get<RiskThreshold[]>('/rules/thresholds')
export const updateThreshold = (level: string, data: { min_score: number; max_score: number }) =>
  api.put<RiskThreshold>(`/rules/thresholds/${level}`, data)
export const getRules = () => api.get<ClassificationRule[]>('/rules/classification')
export const toggleRule = (id: number) => api.put<ClassificationRule>(`/rules/classification/${id}/toggle`)
export const updateRule = (id: number, data: { name?: string; description?: string; impact_score?: number }) =>
  api.put<ClassificationRule>(`/rules/classification/${id}`, data)
export const simulateClassification = (data: object) => api.post('/rules/simulate', data)

export interface RuleStat {
  id: number
  name: string
  is_active: boolean
  affected_alerts: number
}

export const getRuleStats = () => api.get<RuleStat[]>('/rules/classification/stats')
