import api from './client'

export interface ManagerAlertItem {
  id: number
  alert_id: number
  message: string
  is_read: boolean
  created_at: string
  alert_title: string | null
  risk_level: string | null
}

export const getManagerAlerts = () => api.get<ManagerAlertItem[]>('/manager-alerts')
export const getUnreadCount = () => api.get<{ unread: number }>('/manager-alerts/unread-count')
export const markRead = (id: number) => api.put(`/manager-alerts/${id}/read`)
export const markAllRead = () => api.put('/manager-alerts/read-all')
