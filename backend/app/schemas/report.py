from typing import Optional
from datetime import datetime
from pydantic import BaseModel


class ReportCreate(BaseModel):
    title: str
    content: str
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None


class ReportUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None


class ReportResponse(BaseModel):
    id: int
    title: str
    content: str
    created_by_id: int
    created_by_username: Optional[str] = None
    start_date: Optional[datetime]
    end_date: Optional[datetime]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
