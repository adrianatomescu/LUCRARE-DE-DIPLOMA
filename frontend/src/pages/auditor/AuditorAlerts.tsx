import AlertsList from '../alerts/AlertsList'

export default function AuditorAlerts() {
  return <AlertsList readOnly canWrite={false} advancedFilters title="Audit Alerte" />
}
