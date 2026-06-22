from typing import List, Optional
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.notification import Notification, NotificationStatus
from app.models.user import UserRole
from app.schemas.notification import NotificationResponse
from app.api.deps import require_role, require_admin
from app.core.redis_client import publish_notification

router = APIRouter(prefix="/notifications", tags=["notifications"])

VIEW_ROLES = (UserRole.ADMINISTRATOR, UserRole.AUDITOR)


def _serialize(n: Notification) -> NotificationResponse:
    resp = NotificationResponse.model_validate(n)
    if n.bank_account:
        resp.account_number = n.bank_account.account_number
        resp.owner_name = n.bank_account.owner_name
    return resp


@router.get("/", response_model=List[NotificationResponse])
def list_notifications(
    status: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    _=Depends(require_role(*VIEW_ROLES)),
):
    q = db.query(Notification)
    if status:
        q = q.filter(Notification.status == status.upper())
    notifications = q.order_by(Notification.created_at.desc()).all()
    return [_serialize(n) for n in notifications]


@router.post("/{notification_id}/resend", response_model=NotificationResponse)
async def resend_notification(notification_id: int, db: Session = Depends(get_db), _=Depends(require_admin)):
    notif = db.query(Notification).filter(Notification.id == notification_id).first()
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found")
    notif.status = NotificationStatus.PENDING
    notif.sent_at = None
    db.commit()

    published = await publish_notification({
        "notification_id": notif.id,
        "alert_id": notif.alert_id,
        "bank_account_id": notif.bank_account_id,
        "account_number": notif.bank_account.account_number if notif.bank_account else None,
        "message": notif.message,
    })
    if not published:
        # fără Redis nu putem livra — marcăm FAILED pentru transparență
        notif.status = NotificationStatus.FAILED
        db.commit()
    db.refresh(notif)
    return _serialize(notif)
