from pydantic import BaseModel
from datetime import datetime


class RiskThresholdUpdate(BaseModel):
    min_score: float
    max_score: float


class RiskThresholdResponse(BaseModel):
    id: int
    level: str
    min_score: float
    max_score: float
    updated_at: datetime

    class Config:
        from_attributes = True


class ClassificationRuleUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    impact_score: float | None = None


class ClassificationRuleResponse(BaseModel):
    id: int
    name: str
    description: str | None
    is_active: bool
    impact_score: float
    created_at: datetime

    class Config:
        from_attributes = True


class SimulateRequest(BaseModel):
    alert_type: str
    severity: str
    failed_attempts: int = 0
    is_suspicious_ip: bool = False
    is_external_source: bool = False


class SimulateResponse(BaseModel):
    risk_score: float
    risk_level: str
    explanation: str
