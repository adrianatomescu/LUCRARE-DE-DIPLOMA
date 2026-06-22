from typing import Optional, List
import enum
from pydantic import BaseModel, Field, field_validator
from datetime import datetime
from app.models.alert import (
    AlertType, Severity, SourceIPReputation, AffectedAsset, RiskLevel,
    AlertStatus, AutomatedAction, ResolutionCategory,
)


class AlertCreate(BaseModel):
    title: str
    description: Optional[str] = None
    alert_type: AlertType
    severity: Severity
    source_ip: Optional[str] = None
    source_ip_reputation: SourceIPReputation = SourceIPReputation.unknown
    failed_attempts: int = 0
    affected_asset: AffectedAsset
    hour_of_day: int = 12
    is_internal_ip: bool = False
    previous_alerts_count: int = 0


class AlertUpdate(BaseModel):
    status: Optional[AlertStatus] = None
    notes: Optional[str] = None


class InvestigateRequest(BaseModel):
    investigation_notes: str = Field(min_length=1, max_length=5000)

    @field_validator("investigation_notes")
    @classmethod
    def validate_notes(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Notițele de investigare nu pot fi goale")
        return value


class ResolveWorkflowRequest(BaseModel):
    action_taken: str = Field(min_length=1, max_length=5000)
    resolution_category: ResolutionCategory
    resolution_notes: str = Field(min_length=1, max_length=5000)

    @field_validator("action_taken", "resolution_notes")
    @classmethod
    def validate_workflow_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Câmpul nu poate fi gol")
        return value


class ResolutionAction(str, enum.Enum):
    BLOCK_SOURCE_IP = "BLOCK_SOURCE_IP"
    ISOLATE_AFFECTED_ASSET = "ISOLATE_AFFECTED_ASSET"
    RESET_CREDENTIALS = "RESET_CREDENTIALS"
    APPLY_FIREWALL_RULE = "APPLY_FIREWALL_RULE"
    PATCH_AFFECTED_ASSET = "PATCH_AFFECTED_ASSET"
    HARDEN_CONFIGURATION = "HARDEN_CONFIGURATION"


class ExecuteResolutionActionRequest(BaseModel):
    action: ResolutionAction


class AlertHistoryResponse(BaseModel):
    id: int
    action: str
    performed_by: Optional[str]
    details: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True


class BankAccountSummary(BaseModel):
    id: int
    account_number: str
    owner_name: str
    account_type: str
    risk_profile: str

    class Config:
        from_attributes = True


class AlertResponse(BaseModel):
    id: int
    title: str
    description: Optional[str]
    alert_type: AlertType
    severity: Severity
    source_ip: Optional[str]
    source_ip_reputation: SourceIPReputation
    failed_attempts: int
    affected_asset: AffectedAsset
    hour_of_day: int
    is_internal_ip: bool
    previous_alerts_count: int
    risk_score: Optional[float]
    risk_level: Optional[RiskLevel]
    assigned_role: Optional[str]
    recommended_action: Optional[str]
    automated_action: Optional[AutomatedAction]
    is_priority: bool = False
    bank_account_id: Optional[int] = None
    assigned_user_id: Optional[int] = None
    event_category: Optional[str] = "ALERT"
    status: AlertStatus
    notes: Optional[str]
    seen_by_analyst: bool = False
    investigation_notes: Optional[str] = None
    action_taken: Optional[str] = None
    resolution_category: Optional[ResolutionCategory] = None
    resolution_notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    history: List[AlertHistoryResponse] = []
    bank_account: Optional[BankAccountSummary] = None

    class Config:
        from_attributes = True


class MLPredictRequest(BaseModel):
    alert_type: str
    severity: str
    source_ip_reputation: str
    failed_attempts: int
    affected_asset: str
    hour_of_day: int
    is_internal_ip: int
    previous_alerts_count: int


class MLPredictResponse(BaseModel):
    risk_level: str
    risk_score: float
    assigned_role: str
    recommended_action: str
    automated_action: str
