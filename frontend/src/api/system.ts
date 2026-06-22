import api from './client'

export interface ServiceStatus {
  name: string
  status: 'online' | 'offline'
  detail: string
}

export const getSystemStatus = () =>
  api.get<{ services: ServiceStatus[] }>('/system/status')
