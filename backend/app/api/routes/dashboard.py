from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.db.database import get_db
from app.models.alert import Alert, AlertStatus, RiskLevel
from app.models.bank_account import BankAccount
from app.models.user import User, UserRole
from app.api.deps import require_role

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

ALL_ROLES = (UserRole.ADMINISTRATOR, UserRole.MANAGER, UserRole.SECURITY_ANALYST,
             UserRole.SECURITY_ENGINEER, UserRole.AUDITOR)
MANAGER_ROLES = (UserRole.ADMINISTRATOR, UserRole.MANAGER)


@router.get("/stats")
def get_dashboard_stats(db: Session = Depends(get_db), _=Depends(require_role(*ALL_ROLES))):
    total = db.query(func.count(Alert.id)).scalar()

    by_risk = {level.value: 0 for level in RiskLevel}
    risk_counts = db.query(Alert.risk_level, func.count(Alert.id)).group_by(Alert.risk_level).all()
    for level, count in risk_counts:
        if level:
            by_risk[level.value] = count

    by_status = {s.value: 0 for s in AlertStatus}
    status_counts = db.query(Alert.status, func.count(Alert.id)).group_by(Alert.status).all()
    for s, count in status_counts:
        if s:
            by_status[s.value] = count

    recent = db.query(Alert).order_by(Alert.updated_at.desc()).limit(10).all()

    return {
        "total_alerts": total,
        "by_risk_level": by_risk,
        "by_status": by_status,
        "recent_alerts": [
            {
                "id": a.id,
                "title": a.title,
                "risk_level": a.risk_level.value if a.risk_level else None,
                "risk_score": a.risk_score,
                "status": a.status.value,
                "created_at": a.created_at.isoformat(),
                "updated_at": a.updated_at.isoformat(),
            }
            for a in recent
        ],
    }


@router.get("/analyst-overview")
def get_analyst_overview(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.SECURITY_ANALYST)),
):
    """Indicatori limitați la alertele atribuite analistului autentificat."""
    base = db.query(Alert).filter(Alert.assigned_user_id == current_user.id)
    alerts = base.all()

    by_risk = {level.value: 0 for level in RiskLevel}
    by_status = {status.value: 0 for status in AlertStatus}
    for item in alerts:
        if item.risk_level:
            by_risk[item.risk_level.value] += 1
        by_status[item.status.value] += 1

    today = datetime.utcnow().date()
    start = today - timedelta(days=6)
    buckets = {
        (start + timedelta(days=index)).isoformat(): {"received": 0, "resolved": 0}
        for index in range(7)
    }
    for item in alerts:
        created_key = item.created_at.date().isoformat()
        if created_key in buckets:
            buckets[created_key]["received"] += 1
        if item.status == AlertStatus.RESOLVED:
            resolved_key = item.updated_at.date().isoformat()
            if resolved_key in buckets:
                buckets[resolved_key]["resolved"] += 1

    return {
        "total_assigned": len(alerts),
        "active": by_status[AlertStatus.NEW.value] + by_status[AlertStatus.IN_PROGRESS.value],
        "resolved": by_status[AlertStatus.RESOLVED.value],
        "unseen": sum(
            1 for item in alerts
            if not item.seen_by_analyst and item.status != AlertStatus.RESOLVED
        ),
        "by_risk_level": by_risk,
        "by_status": by_status,
        "series": [
            {"date": date, **counts}
            for date, counts in buckets.items()
        ],
    }


@router.get("/critical-alerts")
def get_critical_alerts(db: Session = Depends(get_db), _=Depends(require_role(*ALL_ROLES))):
    alerts = (
        db.query(Alert)
        .filter(Alert.risk_level.in_([RiskLevel.CRITICAL, RiskLevel.HIGH]))
        .order_by(Alert.created_at.desc())
        .limit(50)
        .all()
    )
    return [
        {
            "id": a.id,
            "title": a.title,
            "risk_level": a.risk_level.value if a.risk_level else None,
            "risk_score": a.risk_score,
            "status": a.status.value,
            "alert_type": a.alert_type.value,
            "created_at": a.created_at.isoformat(),
        }
        for a in alerts
    ]


@router.get("/report")
def get_summary_report(db: Session = Depends(get_db), _=Depends(require_role(*ALL_ROLES))):
    total = db.query(func.count(Alert.id)).scalar()

    by_risk = {level.value: 0 for level in RiskLevel}
    risk_counts = db.query(Alert.risk_level, func.count(Alert.id)).group_by(Alert.risk_level).all()
    for level, count in risk_counts:
        if level:
            by_risk[level.value] = count

    by_status = {s.value: 0 for s in AlertStatus}
    status_counts = db.query(Alert.status, func.count(Alert.id)).group_by(Alert.status).all()
    for s, count in status_counts:
        if s:
            by_status[s.value] = count

    critical = by_risk.get("CRITICAL", 0)
    high = by_risk.get("HIGH", 0)
    medium = by_risk.get("MEDIUM", 0)
    low = by_risk.get("LOW", 0)

    summary_text = (
        f"În perioada analizată au fost identificate {total} alerte de securitate. "
        f"Dintre acestea, {critical} au fost clasificate ca risc critic, "
        f"{high} ca risc ridicat, {medium} ca risc mediu și {low} ca risc scăzut. "
    )
    if critical > 0:
        summary_text += "Alertele critice necesită analiză prioritară din partea echipei de securitate."

    return {
        "total_alerts": total,
        "by_risk_level": by_risk,
        "by_status": by_status,
        "summary_text": summary_text,
    }


@router.get("/trend")
def get_trend(days: int = Query(7, ge=1, le=30), db: Session = Depends(get_db), _=Depends(require_role(*MANAGER_ROLES))):
    """Numărul de alerte pe ultimele N zile, grupat per risk_level."""
    today = datetime.utcnow().date()
    start = today - timedelta(days=days - 1)
    levels = [l.value for l in RiskLevel]

    # inițializăm structura cu 0 pentru fiecare zi
    buckets = {}
    for i in range(days):
        d = (start + timedelta(days=i)).isoformat()
        buckets[d] = {lvl: 0 for lvl in levels}

    rows = (
        db.query(Alert.created_at, Alert.risk_level)
        .filter(func.date(Alert.created_at) >= start)
        .all()
    )
    for created_at, risk_level in rows:
        d = created_at.date().isoformat()
        if d in buckets and risk_level:
            buckets[d][risk_level.value] += 1

    return {
        "days": days,
        "series": [{"date": d, **counts} for d, counts in buckets.items()],
    }


@router.get("/bank-account-stats")
def get_bank_account_stats(db: Session = Depends(get_db), _=Depends(require_role(*MANAGER_ROLES))):
    week_ago = datetime.utcnow() - timedelta(days=7)
    total_accounts = db.query(func.count(BankAccount.id)).scalar() or 0

    accounts_with_alerts_week = (
        db.query(func.count(func.distinct(Alert.bank_account_id)))
        .filter(Alert.bank_account_id.isnot(None), Alert.created_at >= week_ago)
        .scalar()
        or 0
    )
    accounts_with_active_alerts = (
        db.query(func.count(func.distinct(Alert.bank_account_id)))
        .filter(Alert.bank_account_id.isnot(None), Alert.status != AlertStatus.RESOLVED)
        .scalar()
        or 0
    )

    return {
        "total_accounts": total_accounts,
        "accounts_with_alerts_last_week": accounts_with_alerts_week,
        "accounts_with_active_alerts": accounts_with_active_alerts,
    }
