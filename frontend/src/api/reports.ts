import api from './client'

export interface Report {
  id: number
  title: string
  content: string
  created_by_id: number
  created_by_username: string | null
  start_date: string | null
  end_date: string | null
  created_at: string
  updated_at: string
}

export interface ChartData {
  by_risk_level: Record<string, number>
  by_status: Record<string, number>
  by_event_category: Record<string, number>
  trend: Array<{ date: string; LOW: number; MEDIUM: number; HIGH: number; CRITICAL: number }>
}

export const getReports = () => api.get<Report[]>('/reports')
export const getReport = (id: number) => api.get<Report>(`/reports/${id}`)
export const createReport = (data: { title: string; content: string; start_date?: string; end_date?: string }) =>
  api.post<Report>('/reports', data)
export const updateReport = (id: number, data: Partial<{ title: string; content: string; start_date: string; end_date: string }>) =>
  api.put<Report>(`/reports/${id}`, data)
export const deleteReport = (id: number) => api.delete(`/reports/${id}`)
export const downloadReport = (id: number) => api.get(`/reports/${id}/download`, { responseType: 'blob' })
export const getChartData = (days = 7) => api.get<ChartData>('/reports/chart-data', { params: { days } })
