import api from './client'
import type { Notification } from '../types'

export const getNotifications = (status?: string) =>
  api.get<Notification[]>('/notifications', { params: status ? { status } : {} })

export const resendNotification = (id: number) =>
  api.post<Notification>(`/notifications/${id}/resend`)
