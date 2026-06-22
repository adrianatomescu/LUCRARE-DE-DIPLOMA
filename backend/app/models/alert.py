import enum
from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text, Enum as SAEnum, ForeignKey
from sqlalchemy.orm import relationship
from app.db.database import Base


class AlertType(str, enum.Enum):
    failed_login = "failed_login"
    malware_detection = "malware_detection"
    suspicious_ip = "suspicious_ip"
    data_exfiltration = "data_exfiltration"
    privilege_escalation = "privilege_escalation"
    port_scan = "port_scan"
    policy_violation = "policy_violation"
    system_misconfiguration = "system_misconfiguration"


class Severity(str, enum.Enum):
    low = "low"
    medium = "medium"
    high = "high"


class SourceIPReputation(str, enum.Enum):
    trusted = "trusted"
    unknown = "unknown"
    suspicious = "suspicious"
    malicious = "malicious"


class AffectedAsset(str, enum.Enum):
    workstation = "workstation"
    server = "server"
    database = "database"
    authentication_server = "authentication_server"
    cloud_service = "cloud_service"
    firewall = "firewall"


class RiskLevel(str, enum.Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class AlertStatus(str, enum.Enum):
    NEW = "NEW"
    IN_PROGRESS = "IN_PROGRESS"
    RESOLVED = "RESOLVED"


class AutomatedAction(str, enum.Enum):
    NONE = "NONE"
    CREATE_INVESTIGATION_TASK = "CREATE_INVESTIGATION_TASK"
    SIMULATED_CONTAINMENT = "SIMULATED_CONTAINMENT"
    SIMULATED_IP_BLOCK = "SIMULATED_IP_BLOCK"


class EventCategory(str, enum.Enum):
    EVENT = "EVENT"
    ALERT = "ALERT"
    INCIDENT = "INCIDENT"


class ResolutionCategory(str, enum.Enum):
    FALSE_POSITIVE = "FALSE_POSITIVE"
    TRUE_POSITIVE_RESOLVED = "TRUE_POSITIVE_RESOLVED"
    ESCALATED = "ESCALATED"


class Alert(Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    alert_type = Column(SAEnum(AlertType), nullable=False)
    severity = Column(SAEnum(Severity), nullable=False)
    source_ip = Column(String(50), nullable=True)
    source_ip_reputation = Column(SAEnum(SourceIPReputation), nullable=False, default=SourceIPReputation.unknown)
    failed_attempts = Column(Integer, default=0)
    affected_asset = Column(SAEnum(AffectedAsset), nullable=False)
    hour_of_day = Column(Integer, default=12)
    is_internal_ip = Column(Boolean, default=False)
    previous_alerts_count = Column(Integer, default=0)

    # ML-computed fields
    risk_score = Column(Float, nullable=True)
    risk_level = Column(SAEnum(RiskLevel), nullable=True)
    assigned_role = Column(String(50), nullable=True)
    recommended_action = Column(Text, nullable=True)
    automated_action = Column(SAEnum(AutomatedAction), nullable=True)
    is_priority = Column(Boolean, default=False)

    # Banking / SOAR context
    bank_account_id = Column(Integer, ForeignKey("bank_accounts.id"), nullable=True)
    assigned_user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    event_category = Column(String(20), default="ALERT")  # EVENT / ALERT / INCIDENT

    status = Column(SAEnum(AlertStatus), nullable=False, default=AlertStatus.NEW)
    notes = Column(Text, nullable=True)

    # Workflow de rezolvare pe etape (stil SOC): Investigare -> Acțiune -> Rezoluție
    seen_by_analyst = Column(Boolean, default=False)
    investigation_notes = Column(Text, nullable=True)
    action_taken = Column(Text, nullable=True)
    resolution_category = Column(SAEnum(ResolutionCategory), nullable=True)
    resolution_notes = Column(Text, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    history = relationship("AlertHistory", back_populates="alert", cascade="all, delete-orphan")
    bank_account = relationship("BankAccount", back_populates="alerts")
    assigned_user = relationship("User")
    notifications = relationship("Notification", back_populates="alert")


class AlertHistory(Base):
    __tablename__ = "alert_history"

    id = Column(Integer, primary_key=True, index=True)
    alert_id = Column(Integer, ForeignKey("alerts.id"), nullable=False)
    action = Column(String(255), nullable=False)
    performed_by = Column(String(100), nullable=True)
    details = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    alert = relationship("Alert", back_populates="history")
