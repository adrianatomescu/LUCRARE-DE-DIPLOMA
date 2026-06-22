import api from './client'
import type { Alert, ResolutionAction, ResolutionCategory } from '../types'

export interface AlertFilters {
  risk_level?: string
  status?: string
  event_category?: string
  assigned_role?: string
  mine?: boolean
  resolved?: boolean
  start?: string
  end?: string
}

export const getAlerts = (params?: AlertFilters) =>
  api.get<Alert[]>('/alerts', { params })

export const getAlert = (id: number) => api.get<Alert>(`/alerts/${id}`)

export const createAlert = (data: Partial<Alert>) => api.post<Alert>('/alerts', data)

export const updateAlert = (id: number, data: { status?: string; notes?: string }) =>
  api.put<Alert>(`/alerts/${id}`, data)

export const classifyAlert = (id: number) => api.post<Alert>(`/alerts/${id}/classify`)

export const notifyAlert = (id: number) => api.post<Alert>(`/alerts/${id}/notify`)

export const simulateIncomingAlert = () => api.post<Alert>('/alerts/simulate-incoming')

export const getAlertHistory = (id: number) => api.get(`/alerts/${id}/history`)

export const getUnseenAlertCount = () => api.get<{ unseen_count: number }>('/alerts/unseen-count')

export const investigateAlert = (id: number, investigation_notes: string) =>
  api.post<Alert>(`/alerts/${id}/investigate`, { investigation_notes })

export const executeResolutionAction = (id: number, action: ResolutionAction) =>
  api.post<Alert>(`/alerts/${id}/actions`, { action })

export const resolveAlertWorkflow = (
  id: number,
  data: { action_taken: string; resolution_category: ResolutionCategory; resolution_notes: string },
) => api.post<Alert>(`/alerts/${id}/resolve-workflow`, data)
