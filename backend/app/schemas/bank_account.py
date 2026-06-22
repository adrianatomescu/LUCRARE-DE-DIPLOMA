from typing import Optional
from datetime import datetime
from pydantic import BaseModel


class BankAccountCreate(BaseModel):
    account_number: str
    owner_name: str
    account_type: str  # checking / savings / credit
    risk_profile: str = "low"  # low / medium / high
    is_active: bool = True


class BankAccountResponse(BaseModel):
    id: int
    account_number: str
    owner_name: str
    account_type: str
    risk_profile: str
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


class BankAccountDetail(BankAccountResponse):
    alert_count: int = 0
    active_alert_count: int = 0
