from typing import List
from datetime import datetime, timedelta
import io

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.report import Report
from app.models.alert import Alert, RiskLevel, AlertStatus
from app.models.user import User, UserRole
from app.schemas.report import ReportCreate, ReportUpdate, ReportResponse
from app.api.deps import require_role

router = APIRouter(prefix="/reports", tags=["reports"])

REPORT_ROLES = (UserRole.ADMINISTRATOR, UserRole.AUDITOR, UserRole.MANAGER)


@router.get("/chart-data")
def get_chart_data(days: int = 7, db: Session = Depends(get_db), _=Depends(require_role(*REPORT_ROLES))):
    """Date agregate pentru graficele afișate în pagina de rapoarte."""
    by_risk = {level.value: 0 for level in RiskLevel}
    for level, count in db.query(Alert.risk_level, func.count(Alert.id)).group_by(Alert.risk_level).all():
        if level:
            by_risk[level.value] = count

    by_status = {s.value: 0 for s in AlertStatus}
    for s, count in db.query(Alert.status, func.count(Alert.id)).group_by(Alert.status).all():
        by_status[s.value] = count

    by_category = {"EVENT": 0, "ALERT": 0, "INCIDENT": 0}
    for cat, count in db.query(Alert.event_category, func.count(Alert.id)).group_by(Alert.event_category).all():
        if cat in by_category:
            by_category[cat] = count

    start = (datetime.utcnow() - timedelta(days=days - 1)).date()
    levels = [l.value for l in RiskLevel]
    buckets = {(start + timedelta(days=i)).isoformat(): {lvl: 0 for lvl in levels} for i in range(days)}
    for created_at, risk_level in db.query(Alert.created_at, Alert.risk_level).filter(func.date(Alert.created_at) >= start).all():
        d = created_at.date().isoformat()
        if d in buckets and risk_level:
            buckets[d][risk_level.value] += 1

    return {
        "by_risk_level": by_risk,
        "by_status": by_status,
        "by_event_category": by_category,
        "trend": [{"date": d, **counts} for d, counts in buckets.items()],
    }


def _serialize(r: Report) -> ReportResponse:
    resp = ReportResponse.model_validate(r)
    resp.created_by_username = r.created_by.username if r.created_by else None
    return resp


@router.get("/", response_model=List[ReportResponse])
def list_reports(db: Session = Depends(get_db), _=Depends(require_role(*REPORT_ROLES))):
    reports = db.query(Report).order_by(Report.created_at.desc()).all()
    return [_serialize(r) for r in reports]


@router.post("/", response_model=ReportResponse, status_code=201)
def create_report(
    data: ReportCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(*REPORT_ROLES)),
):
    report = Report(**data.model_dump(), created_by_id=current_user.id)
    db.add(report)
    db.commit()
    db.refresh(report)
    return _serialize(report)


@router.get("/{report_id}", response_model=ReportResponse)
def get_report(report_id: int, db: Session = Depends(get_db), _=Depends(require_role(*REPORT_ROLES))):
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    return _serialize(report)


@router.put("/{report_id}", response_model=ReportResponse)
def update_report(
    report_id: int,
    data: ReportUpdate,
    db: Session = Depends(get_db),
    _=Depends(require_role(*REPORT_ROLES)),
):
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(report, field, value)
    db.commit()
    db.refresh(report)
    return _serialize(report)


@router.delete("/{report_id}", status_code=204)
def delete_report(report_id: int, db: Session = Depends(get_db), _=Depends(require_role(*REPORT_ROLES))):
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    db.delete(report)
    db.commit()


@router.get("/{report_id}/download")
def download_report(report_id: int, db: Session = Depends(get_db), _=Depends(require_role(*REPORT_ROLES))):
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    lines = [
        f"# {report.title}",
        "",
        f"Autor: {report.created_by.username if report.created_by else '—'}",
        f"Creat: {report.created_at.isoformat()}",
    ]
    if report.start_date or report.end_date:
        lines.append(
            f"Interval: {report.start_date.date() if report.start_date else '—'} → "
            f"{report.end_date.date() if report.end_date else '—'}"
        )
    lines += ["", "---", "", report.content]

    buffer = io.StringIO("\n".join(lines))
    filename = f"raport_{report.id}_{datetime.utcnow().strftime('%Y%m%d')}.md"
    return StreamingResponse(
        iter([buffer.getvalue()]),
        media_type="text/markdown",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )
