import type { RiskLevel, AlertStatus } from '../types'

export const riskColors: Record<RiskLevel, string> = {
  CRITICAL: 'badge-critical',
  HIGH: 'badge-high',
  MEDIUM: 'badge-medium',
  LOW: 'badge-low',
}

export const statusColors: Record<AlertStatus, string> = {
  NEW: 'badge-new',
  IN_PROGRESS: 'badge-progress',
  RESOLVED: 'badge-resolved',
}

export const riskLabel: Record<RiskLevel, string> = {
  CRITICAL: 'Critical',
  HIGH: 'High',
  MEDIUM: 'Medium',
  LOW: 'Low',
}

export const statusLabel: Record<AlertStatus, string> = {
  NEW: 'New',
  IN_PROGRESS: 'In Progress',
  RESOLVED: 'Resolved',
}

export const actionLabel: Record<string, string> = {
  NONE: 'None',
  CREATE_INVESTIGATION_TASK: 'Investigation Task Created',
  SIMULATED_CONTAINMENT: 'Simulated Containment',
  SIMULATED_IP_BLOCK: 'Simulated IP Block',
}

/**
 * Scor de postură de securitate (0–100) derivat din distribuția pe niveluri de risc.
 * Mai multe alerte critice/ridicate => scor mai mic. 100 = fără expunere.
 */
export function securityPostureScore(byRisk: Record<RiskLevel, number>): number {
  const weights: Record<RiskLevel, number> = { CRITICAL: 1, HIGH: 0.7, MEDIUM: 0.4, LOW: 0.1 }
  const total = (Object.values(byRisk) as number[]).reduce((a, b) => a + b, 0)
  if (total === 0) return 100
  const exposure = (Object.entries(byRisk) as [RiskLevel, number][])
    .reduce((sum, [lvl, n]) => sum + weights[lvl] * n, 0) / total
  return Math.round((1 - exposure) * 100)
}

export function formatDate(iso: string) {
  return new Date(iso).toLocaleString('ro-RO', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}
