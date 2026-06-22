import api from './client'

export interface TableData {
  table: string
  columns: string[]
  rows: Record<string, any>[]
  total: number
  page: number
  page_size: number
}

export const getTables = () => api.get<string[]>('/database/tables')
export const getTableRows = (table: string, page = 1, pageSize = 50) =>
  api.get<TableData>(`/database/tables/${table}`, { params: { page, page_size: pageSize } })
