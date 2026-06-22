from typing import Optional
from datetime import datetime
from pydantic import BaseModel
from app.models.notification import NotificationStatus


class NotificationResponse(BaseModel):
    id: int
    bank_account_id: int
    alert_id: int
    message: str
    status: NotificationStatus
    sent_at: Optional[datetime]
    created_at: datetime
    account_number: Optional[str] = None
    owner_name: Optional[str] = None

    class Config:
        from_attributes = True
