from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.manager_alert import ManagerAlert
from app.models.user import UserRole
from app.api.deps import require_role

router = APIRouter(prefix="/manager-alerts", tags=["manager-alerts"])

MANAGER_ROLES = (UserRole.ADMINISTRATOR, UserRole.MANAGER)


@router.get("/")
def list_manager_alerts(db: Session = Depends(get_db), _=Depends(require_role(*MANAGER_ROLES))):
    items = db.query(ManagerAlert).order_by(ManagerAlert.created_at.desc()).limit(100).all()
    return [
        {
            "id": m.id,
            "alert_id": m.alert_id,
            "message": m.message,
            "is_read": m.is_read,
            "created_at": m.created_at.isoformat(),
            "alert_title": m.alert.title if m.alert else None,
            "risk_level": m.alert.risk_level.value if m.alert and m.alert.risk_level else None,
        }
        for m in items
    ]


@router.get("/unread-count")
def unread_count(db: Session = Depends(get_db), _=Depends(require_role(*MANAGER_ROLES))):
    count = db.query(func.count(ManagerAlert.id)).filter(ManagerAlert.is_read == False).scalar()  # noqa: E712
    return {"unread": count or 0}


@router.put("/{manager_alert_id}/read")
def mark_read(manager_alert_id: int, db: Session = Depends(get_db), _=Depends(require_role(*MANAGER_ROLES))):
    item = db.query(ManagerAlert).filter(ManagerAlert.id == manager_alert_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Not found")
    item.is_read = True
    db.commit()
    return {"detail": "ok"}


@router.put("/read-all")
def mark_all_read(db: Session = Depends(get_db), _=Depends(require_role(*MANAGER_ROLES))):
    db.query(ManagerAlert).filter(ManagerAlert.is_read == False).update({"is_read": True})  # noqa: E712
    db.commit()
    return {"detail": "ok"}
