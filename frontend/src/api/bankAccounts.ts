import api from './client'
import type { BankAccount, Alert } from '../types'

export const getBankAccounts = () => api.get<BankAccount[]>('/bank-accounts')
export const getBankAccount = (id: number) => api.get<BankAccount>(`/bank-accounts/${id}`)
export const createBankAccount = (data: {
  account_number: string
  owner_name: string
  account_type: string
  risk_profile: string
}) => api.post<BankAccount>('/bank-accounts', data)
export const generateAlert = (id: number) => api.post<Alert>(`/bank-accounts/${id}/generate-alert`)
