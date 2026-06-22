import api from './client'

export interface AuditStats {
  resolved_last_month: number
  avg_resolution_hours: number
  by_event_category: Record<string, number>
}

export const getAuditStats = () => api.get<AuditStats>('/audit/stats')

export const exportAuditLog = (start?: string, end?: string) =>
  api.get('/audit/export', {
    params: { start: start || undefined, end: end || undefined },
    responseType: 'blob',
  })
