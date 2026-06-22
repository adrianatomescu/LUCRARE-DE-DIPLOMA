import csv
import io
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.alert import Alert, AlertHistory, AlertStatus
from app.models.user import UserRole
from app.api.deps import require_role

router = APIRouter(prefix="/audit", tags=["audit"])

AUDIT_ROLES = (UserRole.ADMINISTRATOR, UserRole.AUDITOR)


@router.get("/stats")
def audit_stats(db: Session = Depends(get_db), _=Depends(require_role(*AUDIT_ROLES))):
    month_ago = datetime.utcnow() - timedelta(days=30)

    resolved_last_month = (
        db.query(func.count(Alert.id))
        .filter(Alert.status == AlertStatus.RESOLVED, Alert.updated_at >= month_ago)
        .scalar()
        or 0
    )

    # Timp mediu de rezolvare (ore) pe alertele RESOLVED
    resolved = (
        db.query(Alert.created_at, Alert.updated_at)
        .filter(Alert.status == AlertStatus.RESOLVED)
        .all()
    )
    avg_hours = 0.0
    if resolved:
        total_seconds = sum((u - c).total_seconds() for c, u in resolved if u and c)
        avg_hours = round((total_seconds / len(resolved)) / 3600, 1)

    by_category = {"EVENT": 0, "ALERT": 0, "INCIDENT": 0}
    rows = db.query(Alert.event_category, func.count(Alert.id)).group_by(Alert.event_category).all()
    for cat, count in rows:
        if cat in by_category:
            by_category[cat] = count

    return {
        "resolved_last_month": resolved_last_month,
        "avg_resolution_hours": avg_hours,
        "by_event_category": by_category,
    }


@router.get("/export")
def export_audit_log(
    start: Optional[str] = Query(None),
    end: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    _=Depends(require_role(*AUDIT_ROLES)),
):
    """Exportă jurnalul de audit (alert_history) ca CSV pentru intervalul dat."""
    q = db.query(AlertHistory)
    if start:
        try:
            q = q.filter(AlertHistory.created_at >= datetime.fromisoformat(start))
        except ValueError:
            pass
    if end:
        try:
            q = q.filter(AlertHistory.created_at <= datetime.fromisoformat(end))
        except ValueError:
            pass
    entries = q.order_by(AlertHistory.created_at.desc()).all()

    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(["id", "alert_id", "action", "performed_by", "details", "created_at"])
    for e in entries:
        writer.writerow([
            e.id, e.alert_id, e.action, e.performed_by or "",
            (e.details or "").replace("\n", " "), e.created_at.isoformat(),
        ])
    buffer.seek(0)

    filename = f"audit_log_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.csv"
    return StreamingResponse(
        iter([buffer.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )
