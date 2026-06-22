import Report from '../manager/Report'

// Auditor sees the same read-only report as Manager
export default function AuditorReport() {
  return <Report />
}
