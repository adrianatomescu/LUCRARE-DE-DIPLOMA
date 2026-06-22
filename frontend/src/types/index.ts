export type UserRole = 'ADMINISTRATOR' | 'SECURITY_ANALYST' | 'SECURITY_ENGINEER' | 'MANAGER' | 'AUDITOR'

export interface User {
  id: number
  username: string
  email: string
  two_factor_email: string | null
  role: UserRole
  is_active: boolean
  created_at: string
}

export interface AuthState {
  user: User | null
  token: string | null
}

export interface LoginChallenge {
  requires_2fa: true
  challenge_token: string
  masked_email: string
  expires_in_seconds: number
  delivery_status: 'PENDING' | 'SENT' | 'FAILED' | 'DEVELOPMENT' | 'AUTHENTICATOR'
  development_code: string | null
  method: 'authenticator'
  setup_required: boolean
  qr_code_data_url: string | null
  manual_key: string | null
}

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
export type AlertStatus = 'NEW' | 'IN_PROGRESS' | 'RESOLVED'
export type AutomatedAction = 'NONE' | 'CREATE_INVESTIGATION_TASK' | 'SIMULATED_CONTAINMENT' | 'SIMULATED_IP_BLOCK'
export type EventCategory = 'EVENT' | 'ALERT' | 'INCIDENT'
export type NotificationStatus = 'PENDING' | 'SENT' | 'FAILED'
export type ResolutionCategory = 'FALSE_POSITIVE' | 'TRUE_POSITIVE_RESOLVED' | 'ESCALATED'
export type ResolutionAction =
  | 'BLOCK_SOURCE_IP'
  | 'ISOLATE_AFFECTED_ASSET'
  | 'RESET_CREDENTIALS'
  | 'APPLY_FIREWALL_RULE'
  | 'PATCH_AFFECTED_ASSET'
  | 'HARDEN_CONFIGURATION'

export interface BankAccountSummary {
  id: number
  account_number: string
  owner_name: string
  account_type: string
  risk_profile: string
}

export interface BankAccount extends BankAccountSummary {
  is_active: boolean
  created_at: string
  alert_count?: number
  active_alert_count?: number
}

export interface Notification {
  id: number
  bank_account_id: number
  alert_id: number
  message: string
  status: NotificationStatus
  sent_at: string | null
  created_at: string
  account_number: string | null
  owner_name: string | null
}

export interface AlertHistory {
  id: number
  action: string
  performed_by: string | null
  details: string | null
  created_at: string
}

export interface Alert {
  id: number
  title: string
  description: string | null
  alert_type: string
  severity: string
  source_ip: string | null
  source_ip_reputation: string
  failed_attempts: number
  affected_asset: string
  hour_of_day: number
  is_internal_ip: boolean
  previous_alerts_count: number
  risk_score: number | null
  risk_level: RiskLevel | null
  assigned_role: string | null
  recommended_action: string | null
  automated_action: AutomatedAction | null
  is_priority: boolean
  bank_account_id: number | null
  assigned_user_id: number | null
  event_category: EventCategory | null
  status: AlertStatus
  notes: string | null
  seen_by_analyst: boolean
  investigation_notes: string | null
  action_taken: string | null
  resolution_category: ResolutionCategory | null
  resolution_notes: string | null
  created_at: string
  updated_at: string
  history: AlertHistory[]
  bank_account: BankAccountSummary | null
}

export interface DashboardStats {
  total_alerts: number
  by_risk_level: Record<RiskLevel, number>
  by_status: Record<AlertStatus, number>
  recent_alerts: Array<{
    id: number
    title: string
    risk_level: RiskLevel | null
    risk_score: number | null
    status: AlertStatus
    created_at: string
    updated_at: string
  }>
}

export interface RiskThreshold {
  id: number
  level: string
  min_score: number
  max_score: number
  updated_at: string
}

export interface ClassificationRule {
  id: number
  name: string
  description: string | null
  is_active: boolean
  impact_score: number
  created_at: string
}
